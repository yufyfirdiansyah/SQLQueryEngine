import { LIMITS } from "../config/tokens.js";
import { sanitizeFileName } from "./escape.js";

export const PROJECT_VERSION = 1;

function clampText(value, max) {
  return String(value ?? "").slice(0, max);
}

export function buildProject(state, { title = "SQL project" } = {}) {
  const now = new Date().toISOString();
  return {
    app: "sql-query-studio",
    version: PROJECT_VERSION,
    title: clampText(title, 120).trim() || "SQL project",
    createdAt: now,
    updatedAt: now,
    source: state.source
      ? {
          type: state.source.type,
          fileName: state.source.fileName || "",
          url: state.source.url || "",
        }
      : null,
    notebook: (state.cells || []).map((cell) => ({
      title: clampText(cell.title, LIMITS.maxTitleLength),
      sql: clampText(cell.sql, LIMITS.maxSqlLength),
    })),
  };
}

export function validateProject(raw) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Project file is not valid JSON.");
  }
  if (raw.version !== PROJECT_VERSION) {
    throw new Error(`Unsupported project version: ${String(raw.version)}`);
  }
  if (!Array.isArray(raw.notebook) || raw.notebook.length === 0) {
    throw new Error("Project has no queries.");
  }

  const cells = raw.notebook.slice(0, LIMITS.maxCells).map((item) => ({
    title: clampText(item && item.title, LIMITS.maxTitleLength),
    sql: clampText(item && item.sql, LIMITS.maxSqlLength),
  }));

  const source =
    raw.source && typeof raw.source === "object"
      ? {
          type: raw.source.type === "gsheet" ? "gsheet" : "file",
          fileName: clampText(raw.source.fileName, 200),
          url: clampText(raw.source.url, 500),
        }
      : null;

  return {
    title: clampText(raw.title, 120).trim() || "SQL project",
    cells,
    source,
  };
}

export function projectFileName(title) {
  return `${sanitizeFileName(title)}.sqlproj.json`;
}

export function projectMarkdownName(title) {
  return `${sanitizeFileName(title)}.md`;
}

function fenceFor(sql) {
  const longest = Math.max(
    0,
    ...(String(sql).match(/`+/g) || []).map((run) => run.length)
  );
  return "`".repeat(Math.max(3, longest + 1));
}

export function projectToMarkdown(project) {
  const lines = [
    `# ${project.title}`,
    "",
    "_Exported from SQL Query Studio · yufy.info_",
    "",
  ];

  if (project.source) {
    lines.push("## Source", "");
    if (project.source.type === "gsheet" && project.source.url) {
      lines.push(`- Google Sheet: ${project.source.url}`);
    } else {
      lines.push(`- File: ${project.source.fileName || "uploaded spreadsheet"}`);
    }
    lines.push("");
  }

  lines.push("## Queries", "");

  project.notebook.forEach((cell, index) => {
    const heading = cell.title?.trim() || `Query ${index + 1}`;
    const fence = fenceFor(cell.sql);
    lines.push(`### ${index + 1}. ${heading}`, "", `${fence}sql`, cell.sql, fence, "");
  });

  lines.push("_Results are not included. Import the source file and run the queries to reproduce them._");
  return lines.join("\n");
}
