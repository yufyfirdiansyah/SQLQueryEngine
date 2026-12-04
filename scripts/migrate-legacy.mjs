import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeCase } from "../api/lib/case.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(root, "legacy-projects.json");
const outDir = path.join(root, "portfolio", "cases");

const DATASET_SOURCE = {
  type: "dataset",
  url: "/datasets/seduhcoffee-public.xlsx",
  fileName: "",
};

const TITLES = {
  "total revenue": "Total revenue",
  "total profit": "Total profit",
  "profit margin (%)": "Profit margin",
  "roasted beans revenue": "Roasted beans revenue",
  "roasted beans revenue share (%)": "Roasted beans revenue share",
  "roasted beans profit margin (%)": "Roasted beans profit margin",
  "marketplace ads share (%)": "Marketplace ads share",
  "revenue & profit per category": "Revenue and profit per category",
  "top 5 products by revenue": "Top 5 products by revenue",
  "monthly sales trend": "Monthly sales trend",
  "aov & items per order": "Average order value and items per order",
  "discount impact analysis": "Discount impact analysis",
  "sales channel performance": "Sales channel performance",
  "total marketing spend per channel": "Marketing spend per channel",
  "channel roas analysis": "Channel ROAS analysis",
  "monthly marketing spend trend": "Monthly marketing spend trend",
  "one-time vs repeat customer distribution": "One-time vs repeat customers",
  "customer purchase frequency distribution": "Purchase frequency distribution",
  "acquisition channel performance": "Acquisition channel performance",
  "basic rfm calculation": "Basic RFM calculation",
  "segmentasi pelanggan rfm": "Customer RFM segmentation",
};

const SQL_OVERRIDES = {
  "Acquisition channel performance": `SELECT
    TRIM(c.acquisition_channel) AS acquisition_channel,
    COUNT(DISTINCT c.customer_id) AS total_acquired_customers,
    COALESCE(SUM(o.Revenue), 0) AS total_revenue_generated,
    ROUND(COALESCE(SUM(o.Revenue), 0) / COUNT(DISTINCT c.customer_id), 0) AS revenue_per_customer
FROM Customers c
LEFT JOIN Orders o ON c.customer_id = o.customer_id
WHERE o.order_id IS NULL OR LOWER(TRIM(o.order_status)) = 'completed'
GROUP BY TRIM(c.acquisition_channel)
ORDER BY total_revenue_generated DESC;`,
};

const PROJECTS = [
  {
    match: (title) => /google\s*sheet/i.test(title),
    title: "SeduhCoffee sales analytics",
    slug: "seduhcoffee-sales-analytics",
    summary:
      "A full retail analytics notebook for SeduhCoffee: revenue and profit, product mix, sales channels, ROAS and customer RFM segmentation across 21 queries.",
    tags: ["Retail", "Coffee", "RFM", "SQL"],
  },
  {
    match: () => true,
    title: "SeduhCoffee revenue and profit",
    slug: "seduhcoffee-revenue-profit",
    summary:
      "Two headline queries for SeduhCoffee: total completed-order revenue and total completed-order profit, computed from the Orders table.",
    tags: ["Retail", "Coffee", "SQL"],
  },
];

function cleanTitle(desc) {
  return String(desc ?? "")
    .replace(/^\s*\d+(?:\.\d+)*\.?\s*/, "")
    .split(":")[0]
    .replace(/\s+/g, " ")
    .trim();
}

function translate(desc, index) {
  const key = cleanTitle(desc).toLowerCase();
  if (TITLES[key]) return TITLES[key];
  return `Query ${index + 1}`;
}

function fallbackTitleFromSql(sql, index) {
  const match = String(sql ?? "").match(/--\s*Cell\s*\d+\s*:\s*(.+)/i);
  if (match) return translate(match[1], index);
  return translate("", index);
}

const projects = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
if (!Array.isArray(projects) || projects.length === 0) {
  console.error("[migrate] legacy-projects.json is empty or invalid");
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
const used = new Set();

for (const project of projects) {
  const override = PROJECTS.find((item) => !used.has(item.slug) && item.match(String(project.title || "")));
  if (!override) {
    console.warn(`[migrate] no mapping for legacy project "${project.title}", skipped`);
    continue;
  }
  used.add(override.slug);

  const notebook = (project.notebook || []).map((query, index) => {
    const title = query.desc ? translate(query.desc, index) : fallbackTitleFromSql(query.sql, index);
    return { title, sql: SQL_OVERRIDES[title] || String(query.sql || "").trim() };
  });

  const record = normalizeCase(
    {
      slug: override.slug,
      title: override.title,
      summary: override.summary,
      tags: override.tags,
      notebook,
      source: DATASET_SOURCE,
    },
    { existing: { createdAt: "2026-10-21T09:00:00.000Z" } }
  );

  fs.writeFileSync(path.join(outDir, `${record.slug}.json`), `${JSON.stringify(record, null, 2)}\n`);
  console.log(`[migrate] ${record.slug}: ${record.notebook.length} queries`);
}

console.log(`[migrate] done → ${outDir}`);
