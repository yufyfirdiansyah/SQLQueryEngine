import { describe, expect, it } from "vitest";
import { CaseError, casePath, normalizeCase, slugify } from "../../api/lib/case.js";

const base = {
  title: "Expiry gravity in FX options",
  summary: "How option expiry clusters pull spot toward specific strikes.",
  sql: "SELECT strike, net FROM walls ORDER BY net DESC;",
  tags: ["FX", "Options", "fx"],
  source: { type: "gsheet", url: "https://docs.google.com/spreadsheets/d/abc123/edit" },
};

describe("slugify", () => {
  it("creates URL-safe slugs", () => {
    expect(slugify("Expiry Gravity — FX Options!")).toBe("expiry-gravity-fx-options");
    expect(slugify("  ")).toBe("");
  });
});

describe("normalizeCase", () => {
  it("normalises a valid payload", () => {
    const item = normalizeCase(base);
    expect(item.slug).toBe("expiry-gravity-in-fx-options");
    expect(item.tags).toEqual(["FX", "Options"]);
    expect(item.source.type).toBe("gsheet");
    expect(Number.isNaN(Date.parse(item.updatedAt))).toBe(false);
  });

  it("preserves createdAt when updating", () => {
    const item = normalizeCase(base, { existing: { createdAt: "2026-01-01T00:00:00.000Z" } });
    expect(item.createdAt).toBe("2026-01-01T00:00:00.000Z");
  });

  it("rejects reserved slugs and invalid sources", () => {
    expect(() => normalizeCase({ ...base, slug: "index" })).toThrow(CaseError);
    expect(() =>
      normalizeCase({ ...base, source: { type: "gsheet", url: "https://example.com/sheet" } })
    ).toThrow(/Google Sheets/);
    expect(() => normalizeCase({ ...base, source: { type: "file", fileName: "" } })).toThrow(
      /file name/i
    );
  });

  it("enforces limits", () => {
    expect(() => normalizeCase({ ...base, title: "x" })).toThrow(/at least/);
    expect(() => normalizeCase({ ...base, summary: "short" })).toThrow(/at least/);
    expect(() => normalizeCase({ ...base, sql: "" })).toThrow(/at least/);
    expect(() => normalizeCase({ ...base, tags: ["1", "2", "3", "4", "5", "6", "7"] })).toThrow(
      /at most 6/
    );
    expect(() => normalizeCase({ ...base, title: "x".repeat(121) })).toThrow(/at most 120/);
  });

  it("normalises a multi-query notebook", () => {
    const item = normalizeCase({
      ...base,
      sql: undefined,
      notebook: [
        { title: "Total revenue", sql: "SELECT SUM(Revenue) FROM Orders;" },
        { title: "", sql: "SELECT COUNT(*) FROM Orders;" },
      ],
      source: { type: "dataset", url: "/datasets/seduhcoffee-public.xlsx" },
    });
    expect(item.notebook).toHaveLength(2);
    expect(item.notebook[0].title).toBe("Total revenue");
    expect(item.notebook[1].title).toBe("Query 2");
    expect(item.sql).toBe(item.notebook[0].sql);
    expect(item.source.type).toBe("dataset");
  });

  it("rejects unknown dataset paths", () => {
    expect(() =>
      normalizeCase({ ...base, source: { type: "dataset", url: "https://evil.example/file.xlsx" } })
    ).toThrow(/datasets/);
  });

  it("accepts a file source and strips whitespace", () => {
    const item = normalizeCase({
      ...base,
      title: "  Revenue mix  ",
      source: { type: "file", fileName: " sales-2026.xlsx " },
    });
    expect(item.title).toBe("Revenue mix");
    expect(item.source).toEqual({ type: "file", url: "", fileName: "sales-2026.xlsx" });
  });
});

describe("casePath", () => {
  it("lives under portfolio/cases", () => {
    expect(casePath("revenue-mix")).toBe("portfolio/cases/revenue-mix.json");
  });
});
