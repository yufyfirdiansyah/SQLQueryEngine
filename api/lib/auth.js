import { pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";

export const PBKDF2_ITERATIONS = 210000;
const HASH_PREFIX = "pbkdf2";

const attempts = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 6;

export function hashPassword(password, { iterations = PBKDF2_ITERATIONS, salt } = {}) {
  const saltBuffer = salt ? Buffer.from(salt, "hex") : randomBytes(16);
  const hash = pbkdf2Sync(String(password), saltBuffer, iterations, 32, "sha256");
  return `${HASH_PREFIX}$${iterations}$${saltBuffer.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== "string") return false;
  const parts = stored.trim().split("$");
  if (parts.length !== 4 || parts[0] !== HASH_PREFIX) return false;

  const iterations = Number(parts[1]);
  const salt = parts[2];
  const expected = parts[3];
  if (!Number.isFinite(iterations) || iterations < 10000 || !salt || !expected) return false;

  const actual = pbkdf2Sync(String(password), Buffer.from(salt, "hex"), iterations, 32, "sha256");
  const expectedBuffer = Buffer.from(expected, "hex");
  if (actual.length !== expectedBuffer.length) return false;
  return timingSafeEqual(actual, expectedBuffer);
}

export function registerFailure(key) {
  const now = Date.now();
  const entry = attempts.get(key) || { count: 0, resetAt: now + WINDOW_MS };
  if (entry.resetAt <= now) {
    entry.count = 0;
    entry.resetAt = now + WINDOW_MS;
  }
  entry.count += 1;
  attempts.set(key, entry);
  return entry.count;
}

export function isRateLimited(key) {
  const entry = attempts.get(key);
  if (!entry) return false;
  if (entry.resetAt <= Date.now()) {
    attempts.delete(key);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

export function clearFailures(key) {
  attempts.delete(key);
}
