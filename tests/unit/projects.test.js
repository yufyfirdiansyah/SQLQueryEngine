import { describe, expect, it } from "vitest";
import {
  PROJECT_VERSION,
  buildProject,
  projectFileName,
  projectMarkdownName,
  projectToMarkdown,
  validateProject,
} from "../../src/core/projects.js";

const state = {
  source: { type: "gsheet", url: "https://docs.google.com/spreadsheets/d/abc123/edit", fileName: "" },
  cells: [
    { id: "a", title: "Revenue by month", sql: "SELECT month, SUM(revenue) FROM sales GROUP BY month;" },
    { id: "b", title: "", sql: "SELECT 1;" },
  ],
};

describe("buildProject", () => {
  it("serialises the workspace with a version and timestamp", () => {
    const project = buildProject(state, { title: "Q1 analysis" });
    expect(project.version).toBe(PROJECT_VERSION);
    expect(project.title).toBe("Q1 analysis");
    expect(project.notebook).toHaveLength(2);
    expect(project.notebook[0]).toEqual({
      title: "Revenue by month",
      sql: state.cells[0].sql,
    });
    expect(project.source).toMatchObject({ type: "gsheet", url: state.source.url });
    expect(Number.isNaN(Date.parse(project.updatedAt))).toBe(false);
  });

  it("falls back to a default title", () => {
    expect(buildProject(state).title).toBe("SQL project");
  });
});

describe("validateProject", () => {
  it("accepts a well-formed project and clamps fields", () => {
    const parsed = validateProject({
      version: PROJECT_VERSION,
      title: "  Demo  ",
      notebook: [{ title: "x".repeat(200), sql: "y".repeat(30000) }],
      source: { type: "file", fileName: "sales.xlsx" },
    });
    expect(parsed.title).toBe("Demo");
    expect(parsed.cells[0].title).toHaveLength(120);
    expect(parsed.cells[0].sql).toHaveLength(20000);
    expect(parsed.source).toEqual({ type: "file", fileName: "sales.xlsx", url: "" });
  });

  it("rejects unsupported versions and empty notebooks", () => {
    expect(() => validateProject({ version: 99, notebook: [] })).toThrow(/Unsupported/);
    expect(() => validateProject({ version: PROJECT_VERSION, notebook: [] })).toThrow(/no queries/);
    expect(() => validateProject(null)).toThrow(/not valid JSON/);
  });

  it("caps the number of cells", () => {
    const notebook = Array.from({ length: 80 }, (_, index) => ({ title: `q${index}`, sql: "SELECT 1;" }));
    expect(validateProject({ version: PROJECT_VERSION, notebook }).cells).toHaveLength(50);
  });
});

describe("projectToMarkdown", () => {
  it("renders headings and fenced SQL blocks", () => {
    const md = projectToMarkdown(buildProject(state, { title: "Q1 analysis" }));
    expect(md).toContain("# Q1 analysis");
    expect(md).toContain("### 1. Revenue by month");
    expect(md).toContain("```sql");
    expect(md).toContain("Google Sheet:");
  });

  it("uses a longer fence when SQL already contains backticks", () => {
    const md = projectToMarkdown({
      title: "Tricky",
      source: null,
      notebook: [{ title: "T", sql: "SELECT ```x``` FROM t;" }],
    });
    expect(md).toContain("````sql");
  });
});

describe("file names", () => {
  it("slugifies project titles", () => {
    expect(projectFileName("Q1 Analysis / EU")).toBe("q1-analysis-eu.sqlproj.json");
    expect(projectMarkdownName("Q1 Analysis / EU")).toBe("q1-analysis-eu.md");
  });
});
