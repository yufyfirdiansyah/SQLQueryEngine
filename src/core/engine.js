import { normalizeRows, sanitizeTableName, uniqueTableName } from "./table.js";
import { LIMITS } from "../config/tokens.js";

const loadedScripts = new Map();
const loadedTables = new Set();

function loadScript(src) {
  if (loadedScripts.has(src)) return loadedScripts.get(src);
  const promise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.append(script);
  });
  loadedScripts.set(src, promise);
  return promise;
}

export async function ensureEngine() {
  await Promise.all([loadScript("/js/xlsx.full.min.js"), loadScript("/js/alasql.min.js")]);
  if (!window.XLSX || !window.alasql) {
    throw new Error("SQL engine failed to initialise.");
  }
  return { xlsx: window.XLSX, alasql: window.alasql };
}

export function dropTables() {
  if (!window.alasql) {
    loadedTables.clear();
    return;
  }
  for (const name of loadedTables) {
    try {
      window.alasql(`DROP TABLE IF EXISTS ${name}`);
    } catch {
      /* ignore drop errors */
    }
  }
  loadedTables.clear();
}

export function registerTable(name, rows) {
  const table = sanitizeTableName(name);
  window.alasql.tables[table] = { data: rows };
  loadedTables.add(table);
  return table;
}

export function gsheetExportUrl(url) {
  const match = String(url ?? "").match(/\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) return null;
  return `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=xlsx`;
}

export async function parseWorkbookData(data, { type, singleSheetName = "" }) {
  await ensureEngine();
  const workbook = window.XLSX.read(data, { type, cellDates: true });
  const tables = {};
  const taken = new Set();
  let totalRows = 0;
  let truncated = false;

  dropTables();

  const renameSingle = workbook.SheetNames.length === 1 && singleSheetName ? singleSheetName : null;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const raw = window.XLSX.utils.sheet_to_json(sheet, { defval: null, raw: true });
    if (!raw.length) continue;
    const { rows: allRows, columns } = normalizeRows(raw);
    if (!allRows.length) continue;

    const rows = allRows.length > LIMITS.maxSheetRows ? allRows.slice(0, LIMITS.maxSheetRows) : allRows;
    if (rows.length < allRows.length) truncated = true;

    const base = sanitizeTableName(renameSingle || sheetName, Object.keys(tables).length);
    const tableName = uniqueTableName(base, taken);
    registerTable(tableName, rows);
    tables[tableName] = { rowCount: rows.length, columns, truncated: rows.length < allRows.length };
    totalRows += rows.length;
  }

  return { tables, totalRows, sheetCount: Object.keys(tables).length, truncated };
}

export async function loadWorkbookFromFile(file) {
  const name = String(file?.name ?? "");
  const isCsv = /\.csv$/i.test(name);
  if (isCsv) {
    const text = await file.text();
    const base = name.replace(/\.[^.]+$/, "");
    return parseWorkbookData(text, { type: "string", singleSheetName: base });
  }
  const buffer = await file.arrayBuffer();
  return parseWorkbookData(new Uint8Array(buffer), { type: "array" });
}

export async function loadWorkbookFromCsvText(text) {
  return parseWorkbookData(text, { type: "string" });
}

export async function loadDatasetFromUrl(url) {
  await ensureEngine();
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load the bundled dataset.");
  const buffer = await response.arrayBuffer();
  return parseWorkbookData(new Uint8Array(buffer), { type: "array" });
}

export async function loadWorkbookFromGoogleSheet(url) {
  const exportUrl = gsheetExportUrl(url);
  if (!exportUrl) throw new Error("That does not look like a Google Sheet link.");
  const response = await fetch(exportUrl);
  if (!response.ok) {
    throw new Error("Could not download the sheet. Set it to 'Anyone with the link can view'.");
  }
  const buffer = await response.arrayBuffer();
  return parseWorkbookData(new Uint8Array(buffer), { type: "array" });
}

export async function runQuery(sql) {
  await ensureEngine();
  const statement = String(sql ?? "").trim();
  if (!statement) throw new Error("Query is empty.");

  const started = performance.now();
  const result = window.alasql(statement);
  const duration = Math.round(performance.now() - started);

  if (Array.isArray(result)) {
    return { rows: result, duration, message: null };
  }
  return { rows: [], duration, message: String(result ?? "Statement executed.") };
}
