function escapeCell(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function rowsToCsv(rows, columns) {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  const keys = columns && columns.length ? columns : Object.keys(rows[0] ?? {});
  const header = keys.map(escapeCell).join(",");
  const body = rows.map((row) => keys.map((key) => escapeCell(row[key])).join(","));
  return [header, ...body].join("\r\n");
}

export function csvFileName(base) {
  const safe = String(base ?? "results")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${safe || "results"}.csv`;
}
