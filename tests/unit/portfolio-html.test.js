import { describe, expect, it } from "vitest";
import { renderCase, renderIndex, renderSitemap, esc } from "../../scripts/lib/portfolio-html.js";

const sample = {
  slug: "expiry-gravity",
  title: "Expiry gravity <FX>",
  summary: "How expiry clusters pull spot & options.",
  sql: 'SELECT * FROM walls WHERE note = "<script>";',
  tags: ["FX", "Options"],
  source: { type: "gsheet", url: "https://docs.google.com/spreadsheets/d/abc/edit" },
  createdAt: "2026-10-20T10:00:00.000Z",
  updatedAt: "2026-10-21T10:00:00.000Z",
};

describe("esc", () => {
  it("escapes HTML entities", () => {
    expect(esc('<a href="x">&\'</a>')).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;");
  });
});

describe("renderIndex", () => {
  it("renders links, meta and structured data", () => {
    const html = renderIndex([sample]);
    expect(html).toContain('/portfolio/expiry-gravity');
    expect(html).toContain("Expiry gravity &lt;FX&gt;");
    expect(html).toContain('name="description"');
    expect(html).toContain('application/ld+json');
    expect(html).toContain("CollectionPage");
    expect(html).not.toContain("<script>alert");
  });

  it("shows an empty state when nothing is published", () => {
    const html = renderIndex([]);
    expect(html).toContain("No published cases yet");
  });
});

describe("renderCase", () => {
  it("renders every query in a multi-query notebook", () => {
    const html = renderCase({
      ...sample,
      notebook: [
        { title: "Total revenue", sql: "SELECT 1;" },
        { title: "Total profit", sql: "SELECT 2;" },
      ],
      source: { type: "dataset", url: "/datasets/seduhcoffee-public.xlsx" },
    });
    expect(html).toContain("Total revenue");
    expect(html).toContain("Total profit");
    expect(html).toContain("Included dataset");
    expect(html).toContain("/?case=expiry-gravity");
    expect((html.match(/<pre>/g) || []).length).toBe(2);
  });

  it("escapes the SQL and links the source", () => {
    const html = renderCase(sample);
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain('FROM walls WHERE note = "<script>"');
    expect(html).toContain("docs.google.com");
    expect(html).toContain('href="/"');
    expect(html).toContain("CreativeWork");
  });
});

describe("renderSitemap", () => {
  it("lists the portfolio and every case", () => {
    const xml = renderSitemap([sample]);
    expect(xml).toContain("<loc>https://sql-query-engine.vercel.app/portfolio</loc>");
    expect(xml).toContain("/portfolio/expiry-gravity");
    expect(xml.startsWith("<?xml")).toBe(true);
  });
});
