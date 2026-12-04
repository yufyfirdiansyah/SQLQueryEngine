import { describe, expect, it } from "vitest";
import { csvFileName, rowsToCsv } from "../../src/features/export/csv.js";

describe("rowsToCsv", () => {
  it("writes a header and rows in column order", () => {
    const csv = rowsToCsv(
      [
        { month: "Jan", revenue: 1200 },
        { month: "Feb", revenue: 980 },
      ],
      ["month", "revenue"]
    );
    expect(csv).toBe("month,revenue\r\nJan,1200\r\nFeb,980");
  });

  it("quotes values containing commas, quotes or newlines", () => {
    const csv = rowsToCsv([{ note: 'a,b', text: 'say "hi"', lines: "one\ntwo" }], [
      "note",
      "text",
      "lines",
    ]);
    expect(csv).toBe('note,text,lines\r\n"a,b","say ""hi""","one\ntwo"');
  });

  it("renders null and undefined as empty cells", () => {
    expect(rowsToCsv([{ a: null, b: undefined, c: 0 }], ["a", "b", "c"])).toBe("a,b,c\r\n,,0");
  });

  it("returns an empty string without rows", () => {
    expect(rowsToCsv([])).toBe("");
    expect(rowsToCsv(null)).toBe("");
  });
});

describe("csvFileName", () => {
  it("slugifies titles", () => {
    expect(csvFileName("Revenue by month")).toBe("revenue-by-month.csv");
    expect(csvFileName("  ")).toBe("results.csv");
  });
});
