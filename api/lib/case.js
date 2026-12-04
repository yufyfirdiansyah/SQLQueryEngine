export const CASE_LIMITS = {
  slugMin: 3,
  slugMax: 80,
  titleMin: 3,
  titleMax: 120,
  summaryMax: 320,
  sqlMax: 20000,
  tagsMax: 6,
  tagMax: 24,
  maxQueries: 50,
};

export const RESERVED_SLUGS = new Set(["index", "cases", "new", "studio"]);

export function slugify(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, CASE_LIMITS.slugMax);
}

export class CaseError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "CaseError";
    this.status = status;
  }
}

function clampText(value, max, label, { min = 0 } = {}) {
  const text = String(value ?? "").trim();
  if (text.length < min) throw new CaseError(`${label} must be at least ${min} characters.`);
  if (text.length > max) throw new CaseError(`${label} must be at most ${max} characters.`);
  return text;
}

function normalizeTags(input) {
  const raw = Array.isArray(input) ? input : String(input ?? "").split(",");
  const seen = new Set();
  const tags = [];
  for (const item of raw) {
    const tag = String(item ?? "").trim().replace(/\s+/g, " ");
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    if (tag.length > CASE_LIMITS.tagMax) throw new CaseError(`Tags must be at most ${CASE_LIMITS.tagMax} characters.`);
    seen.add(key);
    tags.push(tag);
    if (tags.length > CASE_LIMITS.tagsMax) throw new CaseError(`Use at most ${CASE_LIMITS.tagsMax} tags.`);
  }
  return tags;
}

function normalizeSource(input) {
  if (!input || typeof input !== "object") return { type: "none", url: "", fileName: "" };
  const type =
    input.type === "gsheet" || input.type === "file" || input.type === "dataset"
      ? input.type
      : "none";
  const url = clampText(input.url, 500, "Source URL");
  const fileName = clampText(input.fileName, 120, "File name");

  if (type === "dataset") {
    if (!/^\/datasets\/[a-z0-9._-]+$/i.test(url)) {
      throw new CaseError("Dataset path must point to /datasets/?.");
    }
    return { type, url, fileName: "" };
  }

  if (type === "gsheet") {
    if (!/^https:\/\/docs\.google\.com\/spreadsheets\//.test(url)) {
      throw new CaseError("Sheet link must be a Google Sheets URL.");
    }
    return { type, url, fileName: "" };
  }
  if (type === "file") {
    if (!fileName) throw new CaseError("Add the spreadsheet file name.");
    return { type, url: "", fileName };
  }
  return { type: "none", url: "", fileName: "" };
}

function normalizeNotebook(input) {
  const raw = Array.isArray(input.notebook)
    ? input.notebook
    : input.sql
      ? [{ title: input.queryTitle || "Main query", sql: input.sql }]
      : [];

  if (!raw.length) throw new CaseError("Add at least one query.");

  const queries = [];
  for (const item of raw.slice(0, CASE_LIMITS.maxQueries)) {
    const sql = clampText(item && item.sql, CASE_LIMITS.sqlMax, "SQL", { min: 1 });
    const fallback = `Query ${queries.length + 1}`;
    const title = clampText(item && item.title, CASE_LIMITS.titleMax, "Query title") || fallback;
    queries.push({ title, sql });
  }

  return queries;
}

export function normalizeCase(input, { existing = null } = {}) {
  if (!input || typeof input !== "object") throw new CaseError("Case payload is missing.");

  const title = clampText(input.title, CASE_LIMITS.titleMax, "Title", { min: CASE_LIMITS.titleMin });
  const slug = slugify(input.slug || title);
  if (slug.length < CASE_LIMITS.slugMin) throw new CaseError("Slug must be at least 3 characters.");
  if (RESERVED_SLUGS.has(slug)) throw new CaseError(`“${slug}” is a reserved slug.`);

  const summary = clampText(input.summary, CASE_LIMITS.summaryMax, "Summary", { min: 10 });
  const notebook = normalizeNotebook(input);
  const tags = normalizeTags(input.tags);
  const source = normalizeSource(input.source);
  const now = new Date().toISOString();

  return {
    slug,
    title,
    summary,
    sql: notebook[0].sql,
    notebook,
    tags,
    source,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

export function casePath(slug) {
  return `portfolio/cases/${slug}.json`;
}
