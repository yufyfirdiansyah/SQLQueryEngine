import { LIMITS } from "../config/tokens.js";

let counter = 0;

export function newCellId() {
  counter += 1;
  return `cell-${Date.now().toString(36)}-${counter}`;
}

export function createCell(overrides = {}) {
  return {
    id: newCellId(),
    title: "",
    sql: "",
    ...overrides,
  };
}

export function createStore(initialState = {}) {
  let state = {
    cells: Array.isArray(initialState.cells) && initialState.cells.length
      ? initialState.cells
      : [createCell()],
    tables: initialState.tables || {},
    source: initialState.source || null,
  };

  const listeners = new Set();

  function emit(event) {
    for (const listener of listeners) listener(state, event);
  }

  function sanitizeCell(patch) {
    const next = {};
    if (typeof patch.title === "string") next.title = patch.title.slice(0, LIMITS.maxTitleLength);
    if (typeof patch.sql === "string") next.sql = patch.sql.slice(0, LIMITS.maxSqlLength);
    return next;
  }

  return {
    getState() {
      return state;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    addCell(afterId = null, overrides = {}) {
      if (state.cells.length >= LIMITS.maxCells) {
        return { ok: false, reason: "limit" };
      }
      const cell = createCell(overrides);
      const index = afterId ? state.cells.findIndex((item) => item.id === afterId) : -1;
      if (index === -1) state.cells.push(cell);
      else state.cells.splice(index + 1, 0, cell);
      emit({ type: "cells:add", cellId: cell.id });
      return { ok: true, cell };
    },

    removeCell(id) {
      if (state.cells.length <= 1) {
        return { ok: false, reason: "last" };
      }
      const index = state.cells.findIndex((item) => item.id === id);
      if (index === -1) return { ok: false, reason: "missing" };
      state.cells.splice(index, 1);
      emit({ type: "cells:remove", cellId: id });
      return { ok: true };
    },

    updateCell(id, patch) {
      const cell = state.cells.find((item) => item.id === id);
      if (!cell) return false;
      Object.assign(cell, sanitizeCell(patch));
      emit({ type: "cell:update", cellId: id });
      return true;
    },

    setTables(tables) {
      state = { ...state, tables: tables || {} };
      emit({ type: "tables:set" });
    },

    replaceCells(cells) {
      const next = Array.isArray(cells) && cells.length ? cells : [createCell()];
      state = { ...state, cells: next };
      emit({ type: "workspace:reset" });
    },

    setSource(source) {
      state = { ...state, source: source || null };
      emit({ type: "source:set" });
    },

    reset() {
      state = { cells: [createCell()], tables: {}, source: null };
      emit({ type: "workspace:reset" });
    },
  };
}
