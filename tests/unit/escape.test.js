import { describe, expect, it } from "vitest";
import { clampText, escapeHtml, sanitizeFileName } from "../../src/core/escape.js";

describe("escapeHtml", () => {
  it("escapes markup from cells and headers", () => {
    expect(escapeHtml("<img src=x onerror=alert(1)>")).toBe(
      "&lt;img src=x onerror=alert(1)&gt;"
    );
    expect(escapeHtml(`O'Brien & "Co"`)).toBe("O&#39;Brien &amp; &quot;Co&quot;");
  });

  it("handles empty values", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
    expect(escapeHtml(0)).toBe("0");
  });
});

describe("sanitizeFileName", () => {
  it("produces safe slugs", () => {
    expect(sanitizeFileName("  My Q1 Report! ")).toBe("my-q1-report");
    expect(sanitizeFileName("***")).toBe("project");
  });
});

describe("clampText", () => {
  it("trims to the limit", () => {
    expect(clampText("abcdef", 3)).toBe("abc");
    expect(clampText("abc", 10)).toBe("abc");
  });
});
