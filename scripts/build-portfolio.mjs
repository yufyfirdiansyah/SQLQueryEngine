import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeCase } from "../api/lib/case.js";
import {
  renderCase,
  renderIndex,
  renderRobots,
  renderSitemap,
} from "./lib/portfolio-html.js";
import { createEngine, loadDatasetTables, runNotebook } from "./lib/query-runner.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const casesDir = path.join(root, "portfolio", "cases");
const distDir = path.join(root, "dist");
const outDir = path.join(distDir, "portfolio");

function readCases() {
  if (!fs.existsSync(casesDir)) return [];
  const files = fs
    .readdirSync(casesDir)
    .filter((name) => name.endsWith(".json"))
    .sort();

  const cases = [];
  const seen = new Set();

  for (const file of files) {
    const fullPath = path.join(casesDir, file);
    try {
      const raw = JSON.parse(fs.readFileSync(fullPath, "utf8").replace(/^\uFEFF/, ""));
      const normalized = normalizeCase(raw, { existing: raw });
      if (normalized.slug !== path.basename(file, ".json")) {
        throw new Error(`slug mismatch: file is ${path.basename(file, ".json")}`);
      }
      if (seen.has(normalized.slug)) throw new Error(`duplicate slug: ${normalized.slug}`);
      seen.add(normalized.slug);
      cases.push({
        ...normalized,
        createdAt: raw.createdAt || normalized.createdAt,
        updatedAt: raw.updatedAt || normalized.updatedAt,
      });
    } catch (error) {
      console.warn(`[portfolio] skipped ${file}: ${error.message}`);
    }
  }

  return cases.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

function main() {
  const cases = readCases();
  fs.mkdirSync(outDir, { recursive: true });
  const resultsDir = path.join(outDir, "results");

  const indexHtml = renderIndex(cases);
  fs.writeFileSync(path.join(outDir, "index.html"), indexHtml);
  fs.writeFileSync(path.join(distDir, "portfolio.html"), indexHtml);

  let engine = null;
  let loadedDataset = null;

  for (const item of cases) {
    let results = null;
    if (item.source?.type === "dataset") {
      engine = engine || createEngine(root);
      if (loadedDataset !== item.source.url) {
        loadDatasetTables({ root, datasetUrl: item.source.url, engine });
        loadedDataset = item.source.url;
      }
      const started = Date.now();
      try {
        results = runNotebook({
          notebook: item.notebook,
          engine,
          resultsDir,
          slug: item.slug,
        });
        console.log(`[portfolio] ${item.slug}: ${item.notebook.length} queries in ${Date.now() - started}ms`);
      } catch (error) {
        console.warn(`[portfolio] ${item.slug}: query results failed (${error.message})`);
      }
    }
    fs.writeFileSync(path.join(outDir, `${item.slug}.html`), renderCase(item, results));
  }

  fs.writeFileSync(path.join(outDir, "cases.json"), `${JSON.stringify(cases, null, 2)}\n`);
  fs.writeFileSync(path.join(distDir, "sitemap.xml"), renderSitemap(cases));
  fs.writeFileSync(path.join(distDir, "robots.txt"), renderRobots());

  console.log(`[portfolio] ${cases.length} case(s) rendered into dist/portfolio`);
}

main();
