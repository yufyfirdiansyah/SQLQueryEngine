import { describe, expect, it } from "vitest";
import { clearSession, readSession, writeSession } from "../../src/core/session.js";
import { LIMITS, STORAGE_KEYS } from "../../src/config/tokens.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    data,
  };
}

describe("session", () => {
  it("round-trips cells", () => {
    const storage = memoryStorage();
    const state = { cells: [{ id: "a", title: "Q1", sql: "SELECT 1;" }] };
    expect(writeSession(state, storage)).toBe(true);
    const loaded = readSession(storage);
    expect(loaded.cells).toHaveLength(1);
    expect(loaded.cells[0].title).toBe("Q1");
    expect(loaded.cells[0].sql).toBe("SELECT 1;");
  });

  it("rejects invalid payloads", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEYS.session, "{not json");
    expect(readSession(storage)).toBeNull();

    storage.setItem(STORAGE_KEYS.session, JSON.stringify({ version: 99, cells: [] }));
    expect(readSession(storage)).toBeNull();

    storage.setItem(STORAGE_KEYS.session, JSON.stringify({ version: 1, cells: [] }));
    expect(readSession(storage)).toBeNull();
  });

  it("clamps cell count and text length", () => {
    const storage = memoryStorage();
    const cells = Array.from({ length: LIMITS.maxCells + 5 }, () => ({
      id: "x",
      title: "t".repeat(LIMITS.maxTitleLength + 10),
      sql: "s".repeat(LIMITS.maxSqlLength + 10),
    }));
    writeSession({ cells }, storage);
    const loaded = readSession(storage);
    expect(loaded.cells).toHaveLength(LIMITS.maxCells);
    expect(loaded.cells[0].title).toHaveLength(LIMITS.maxTitleLength);
    expect(loaded.cells[0].sql).toHaveLength(LIMITS.maxSqlLength);
  });

  it("clears the session", () => {
    const storage = memoryStorage();
    writeSession({ cells: [{ id: "a", title: "", sql: "" }] }, storage);
    clearSession(storage);
    expect(storage.getItem(STORAGE_KEYS.session)).toBeNull();
  });
});
