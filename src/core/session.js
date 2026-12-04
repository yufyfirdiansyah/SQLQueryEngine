import { LIMITS, STORAGE_KEYS } from "../config/tokens.js";
import { createCell } from "./store.js";

const VERSION = 1;

function clampText(value, max) {
  return String(value ?? "").slice(0, max);
}

function normalizeCells(raw) {
  if (!Array.isArray(raw)) return null;
  const cells = raw
    .slice(0, LIMITS.maxCells)
    .filter((cell) => cell && typeof cell === "object")
    .map((cell) => ({
      id: createCell().id,
      title: clampText(cell.title, LIMITS.maxTitleLength),
      sql: clampText(cell.sql, LIMITS.maxSqlLength),
    }));
  return cells.length ? cells : null;
}

export function readSession(storage = globalThis.sessionStorage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEYS.session);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== VERSION) return null;
    const cells = normalizeCells(parsed.cells);
    if (!cells) return null;
    return { cells };
  } catch {
    return null;
  }
}

export function writeSession(state, storage = globalThis.sessionStorage) {
  if (!storage) return false;
  try {
    const payload = {
      version: VERSION,
      savedAt: new Date().toISOString(),
      cells: state.cells.map((cell) => ({
        title: clampText(cell.title, LIMITS.maxTitleLength),
        sql: clampText(cell.sql, LIMITS.maxSqlLength),
      })),
    };
    storage.setItem(STORAGE_KEYS.session, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearSession(storage = globalThis.sessionStorage) {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEYS.session);
  } catch {
    /* ignore unavailable storage */
  }
}
