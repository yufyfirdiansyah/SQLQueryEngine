import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const INLINE_ROW_LIMIT = 2000;
const SHOW_ALL_ROW_LIMIT = 200;

function valueForJson(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") return JSON.stringify(value);
  return value;
}

function columnsOf(rows) {
  const columns = [];
  const seen = new Set();
  for (const row of rows) {
    for (const key of Object.keys(row || {})) {
      if (!seen.has(key)) {
        seen.add(key);
        columns.push(key);
      }
    }
  }
  return columns;
}

function toJsonRows(rows, columns) {
  return rows.map((row) => {
    const clean = {};
    for (const column of columns) clean[column] = valueForJson(row[column]);
    return clean;
  });
}

export function createEngine(root) {
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    Buffer,
    Uint8Array,
    ArrayBuffer,
    TextEncoder,
    TextDecoder,
    Date,
    Math,
    JSON,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(
    `${fs.readFileSync(path.join(root, "public", "js", "xlsx.full.min.js"), "utf8")}
;globalThis.XLSX = XLSX;`,
    sandbox
  );
  vm.runInContext(
    `${fs.readFileSync(path.join(root, "public", "js", "alasql.min.js"), "utf8")}
;globalThis.alasql = alasql;`,
    sandbox
  );
  return { XLSX: sandbox.XLSX, alasql: sandbox.alasql };
}

export function loadDatasetTables({ root, datasetUrl, engine }) {
  const relative = String(datasetUrl || "").replace(/^\/datasets\//, "");
  const file = path.join(root, "public", "datasets", relative);
  if (!fs.existsSync(file)) throw new Error(`dataset not found: ${file}`);
  const workbook = engine.XLSX.read(fs.readFileSync(file), { type: "buffer", cellDates: true });
  for (const name of workbook.SheetNames) {
    const rows = engine.XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval: null, raw: true });
    engine.alasql.tables[name] = { data: rows };
  }
  return workbook.SheetNames;
}

export function runNotebook({ notebook, engine, resultsDir, slug }) {
  fs.mkdirSync(resultsDir, { recursive: true });
  return notebook.map((query, index) => {
    const result = engine.alasql(query.sql);
    const rows = Array.isArray(result) ? result : [];
    const columns = columnsOf(rows);
    const jsonRows = toJsonRows(rows, columns);

    if (jsonRows.length > INLINE_ROW_LIMIT) {
      const fileName = `${slug}-${index + 1}.json`;
      fs.writeFileSync(
        path.join(resultsDir, fileName),
        `${JSON.stringify({ columns, rows: jsonRows }, null, 2)}\n`
      );
      return {
        columns,
        rows: jsonRows.slice(0, SHOW_ALL_ROW_LIMIT),
        totalRows: jsonRows.length,
        showAllUrl: `/portfolio/results/${fileName}`,
      };
    }

    return {
      columns,
      rows: jsonRows,
      totalRows: jsonRows.length,
      showAllUrl: null,
    };
  });
}
