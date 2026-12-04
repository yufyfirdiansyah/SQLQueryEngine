import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_URL =
  "https://docs.google.com/spreadsheets/d/1uBD_hM53gIpAIwKmwStC6KNzqeWFRPtW/export?format=xlsx";

const KEEP_SHEETS = ["Orders", "Customers", "Marketing_Spend", "RFM_Cleaned"];
const DROP_COLUMNS = {
  Orders: ["review_text", "city", "cities", "province"],
  Customers: [
    "customer_name",
    "customer_name_1",
    "phone",
    "phone_1",
    "gender",
    "gender_1",
    "age",
    "age_1",
    "city",
    "city_1",
    "province",
  ],
  RFM_Cleaned: ["Customer_name"],
  Marketing_Spend: [],
};
const DROP_PATTERNS = [/^__EMPTY/i];
const PII_TOKENS = [
  /customer_name/i,
  /^phone/i,
  /^gender/i,
  /^age(_1)?$/i,
  /^city/i,
  /^province$/i,
  /review_text/i,
];
const REQUIRED_COLUMNS = {
  Orders: ["order_id", "order_status", "Revenue", "Profit", "Category", "channel_mapped", "quantity2", "unit_price", "discount_pct", "Year_Month"],
  Customers: ["customer_id", "acquisition_channel", "TotalSpend_perCustomers", "acquisitionchannel_mapped"],
  Marketing_Spend: ["month", "channel", "spend_idr"],
  RFM_Cleaned: ["Customer_Id", "Segmen_RFM", "R_Score", "F_Score", "M_Score", "Hari", "Total Monetary"],
};

function loadXlsx() {
  const code = fs.readFileSync(path.join(root, "public", "js", "xlsx.full.min.js"), "utf8");
  const context = {
    console,
    setTimeout,
    clearTimeout,
    Buffer,
    Uint8Array,
    ArrayBuffer,
    TextEncoder,
    TextDecoder,
  };
  vm.createContext(context);
  vm.runInContext(`${code}\n;globalThis.__XLSX__ = XLSX;`, context);
  return context.__XLSX__;
}

function fail(message) {
  console.error(`[dataset] FAILED: ${message}`);
  process.exit(1);
}

const XLSX = loadXlsx();

console.log("[dataset] downloading source sheet…");
const response = await fetch(SOURCE_URL);
if (!response.ok) fail(`download returned HTTP ${response.status}`);
const sourceBuffer = new Uint8Array(await response.arrayBuffer());
console.log(`[dataset] downloaded ${(sourceBuffer.length / 1024 / 1024).toFixed(2)} MB`);

const sourceWorkbook = XLSX.read(sourceBuffer, { type: "array", cellDates: true });
const outWorkbook = XLSX.utils.book_new();
const manifestSheets = [];

for (const sheetName of KEEP_SHEETS) {
  if (!sourceWorkbook.SheetNames.includes(sheetName)) fail(`missing sheet "${sheetName}"`);

  const rawRows = XLSX.utils.sheet_to_json(sourceWorkbook.Sheets[sheetName], {
    defval: null,
    raw: true,
  });
  if (!rawRows.length) fail(`sheet "${sheetName}" is empty`);

  const allColumns = [];
  const seen = new Set();
  for (const row of rawRows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        allColumns.push(key);
      }
    }
  }

  const dropped = allColumns.filter(
    (column) =>
      DROP_COLUMNS[sheetName].includes(column) || DROP_PATTERNS.some((pattern) => pattern.test(column))
  );
  const kept = allColumns.filter((column) => !dropped.includes(column));

  const leaked = kept.filter((column) => PII_TOKENS.some((pattern) => pattern.test(column)));
  if (leaked.length) fail(`PII columns still present in ${sheetName}: ${leaked.join(", ")}`);

  for (const required of REQUIRED_COLUMNS[sheetName]) {
    if (!kept.includes(required)) fail(`required column "${required}" missing from ${sheetName}`);
  }

  const rows = rawRows.map((row) => {
    const clean = {};
    for (const column of kept) clean[column] = row[column] ?? null;
    return clean;
  });

  const sheet = XLSX.utils.json_to_sheet(rows, { cellDates: true });
  XLSX.utils.book_append_sheet(outWorkbook, sheet, sheetName);
  manifestSheets.push({ name: sheetName, rows: rows.length, columns: kept.length });
  console.log(`[dataset] ${sheetName}: ${rows.length} rows, ${kept.length} columns (dropped ${dropped.length})`);
}

const output = XLSX.write(outWorkbook, { type: "buffer", bookType: "xlsx", compression: true });
const outputPath = path.join(root, "public", "datasets", "seduhcoffee-public.xlsx");
fs.writeFileSync(outputPath, output);

const manifest = {
  id: "seduhcoffee",
  title: "SeduhCoffee sales analytics",
  file: "/datasets/seduhcoffee-public.xlsx",
  bytes: output.length,
  sha256: createHash("sha256").update(output).digest("hex"),
  generatedAt: new Date().toISOString(),
  sheets: manifestSheets,
  privacy: "Personal identifiers, contact details and free-text reviews removed.",
};
fs.writeFileSync(path.join(root, "public", "datasets", "seduhcoffee-public.json"), `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`[dataset] wrote ${(output.length / 1024 / 1024).toFixed(2)} MB to public/datasets/seduhcoffee-public.xlsx`);
console.log(`[dataset] sha256 ${manifest.sha256.slice(0, 16)}…`);
