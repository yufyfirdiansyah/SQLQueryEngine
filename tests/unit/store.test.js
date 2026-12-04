import { describe, expect, it } from "vitest";
import { createStore } from "../../src/core/store.js";
import { LIMITS } from "../../src/config/tokens.js";

describe("store", () => {
  it("starts with one empty cell", () => {
    const store = createStore();
    const { cells } = store.getState();
    expect(cells).toHaveLength(1);
    expect(cells[0].sql).toBe("");
  });

  it("adds cells after a given cell", () => {
    const store = createStore();
    const first = store.getState().cells[0];
    const result = store.addCell(first.id);
    expect(result.ok).toBe(true);
    const ids = store.getState().cells.map((cell) => cell.id);
    expect(ids[1]).toBe(result.cell.id);
  });

  it("never removes the last cell", () => {
    const store = createStore();
    const last = store.getState().cells[0];
    const result = store.removeCell(last.id);
    expect(result).toEqual({ ok: false, reason: "last" });
    expect(store.getState().cells).toHaveLength(1);
  });

  it("updates title and sql", () => {
    const store = createStore();
    const cell = store.getState().cells[0];
    store.updateCell(cell.id, { title: "Revenue", sql: "SELECT 1;" });
    expect(store.getState().cells[0].title).toBe("Revenue");
    expect(store.getState().cells[0].sql).toBe("SELECT 1;");
  });

  it("enforces the cell limit", () => {
    const store = createStore();
    while (store.getState().cells.length < LIMITS.maxCells) {
      expect(store.addCell().ok).toBe(true);
    }
    expect(store.addCell()).toEqual({ ok: false, reason: "limit" });
  });

  it("emits events and resets", () => {
    const store = createStore();
    const events = [];
    const unsubscribe = store.subscribe((_state, event) => events.push(event.type));
    store.addCell();
    store.setTables({ sales: { rowCount: 2, columns: ["a"] } });
    store.reset();
    unsubscribe();
    expect(events).toEqual(["cells:add", "tables:set", "workspace:reset"]);
    expect(Object.keys(store.getState().tables)).toHaveLength(0);
    expect(store.getState().cells).toHaveLength(1);
  });
});
