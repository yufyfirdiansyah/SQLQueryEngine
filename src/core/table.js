export function sanitizeTableName(raw, fallbackIndex = 0) {
  let name = String(raw ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);

  if (!name) name = `table_${fallbackIndex + 1}`;
  if (/^[0-9]/.test(name)) name = `t_${name}`;
  return name;
}

export function uniqueTableName(base, taken) {
  let name = base;
  let suffix = 2;
  while (taken.has(name)) {
    name = `${base}_${suffix}`.slice(0, 48);
    suffix += 1;
  }
  taken.add(name);
  return name;
}

export function sanitizeColumns(keys) {
  const used = new Set();
  const map = new Map();

  keys.forEach((rawKey) => {
    let column = String(rawKey ?? "")
      .trim()
      .replace(/[^a-zA-Z0-9_ ]+/g, "")
      .replace(/\s+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 64);

    if (!column) column = `column_${used.size + 1}`;
    if (/^[0-9]/.test(column)) column = `c_${column}`;

    let unique = column;
    let suffix = 2;
    while (used.has(unique)) {
      unique = `${column}_${suffix}`;
      suffix += 1;
    }
    used.add(unique);
    map.set(rawKey, unique);
  });

  return map;
}

export function normalizeRows(rawRows) {
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return { rows: [], columns: [] };
  }

  const keys = [];
  const seen = new Set();
  for (const row of rawRows) {
    if (!row || typeof row !== "object") continue;
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    }
  }

  const columnMap = sanitizeColumns(keys);
  const rows = rawRows.map((row) => {
    const next = {};
    for (const [rawKey, column] of columnMap.entries()) {
      const value = row ? row[rawKey] : null;
      next[column] = coerceValue(value);
    }
    return next;
  });

  return { rows, columns: [...columnMap.values()] };
}

export function coerceValue(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  const text = String(value).trim();
  if (!text) return null;
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    const num = Number(text);
    if (Number.isFinite(num)) return num;
  }
  return text;
}
