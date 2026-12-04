import { describe, expect, it } from "vitest";
import {
  coerceValue,
  normalizeRows,
  sanitizeColumns,
  sanitizeTableName,
  uniqueTableName,
} from "../../src/core/table.js";

describe("sanitizeTableName", () => {
  it("keeps letters, digits and underscores", () => {
    expect(sanitizeTableName("Sales 2026")).toBe("Sales_2026");
    expect(sanitizeTableName("q1_revenue")).toBe("q1_revenue");
  });

  it("prefixes names that start with a digit and falls back when empty", () => {
    expect(sanitizeTableName("2026 sales")).toBe("t_2026_sales");
    expect(sanitizeTableName("   ", 2)).toBe("table_3");
  });

  it("strips unsafe characters and trailing underscores", () => {
    expect(sanitizeTableName("fx rates (daily)!")).toBe("fx_rates_daily");
  });
});

describe("uniqueTableName", () => {
  it("adds a numeric suffix on collisions", () => {
    const taken = new Set();
    expect(uniqueTableName("sales", taken)).toBe("sales");
    expect(uniqueTableName("sales", taken)).toBe("sales_2");
    expect(uniqueTableName("sales", taken)).toBe("sales_3");
  });
});

describe("sanitizeColumns", () => {
  it("normalises headers and de-duplicates them", () => {
    const map = sanitizeColumns(["Order ID", "Order_ID", "", "2026", "% Growth"]);
    expect([...map.values()]).toEqual(["Order_ID", "Order_ID_2", "column_3", "c_2026", "Growth"]);
  });
});

describe("coerceValue", () => {
  it("turns numeric strings into numbers and blanks into null", () => {
    expect(coerceValue("12.5")).toBe(12.5);
    expect(coerceValue("-3")).toBe(-3);
    expect(coerceValue("")).toBe(null);
    expect(coerceValue("  ")).toBe(null);
    expect(coerceValue("EUR/USD")).toBe("EUR/USD");
    expect(coerceValue("1.2.3")).toBe("1.2.3");
  });
});

describe("normalizeRows", () => {
  it("returns clean rows and columns", () => {
    const result = normalizeRows([
      { Name: "Alpha", "Revenue 2026": "100", Note: "" },
      { Name: "Beta", "Revenue 2026": 250 },
    ]);
    expect(result.columns).toEqual(["Name", "Revenue_2026", "Note"]);
    expect(result.rows).toEqual([
      { Name: "Alpha", Revenue_2026: 100, Note: null },
      { Name: "Beta", Revenue_2026: 250, Note: null },
    ]);
  });

  it("handles empty input", () => {
    expect(normalizeRows([])).toEqual({ rows: [], columns: [] });
    expect(normalizeRows(null)).toEqual({ rows: [], columns: [] });
  });
});
