import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "sqs_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 8;

export function signSession(secret, ttlSeconds = SESSION_TTL_SECONDS, nowMs = Date.now()) {
  if (!secret) throw new Error("SESSION_SECRET is not configured.");
  const exp = Math.floor(nowMs / 1000) + ttlSeconds;
  const payload = `v1.${exp}.${randomBytes(9).toString("base64url")}`;
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return { token: `${payload}.${signature}`, maxAge: ttlSeconds };
}

export function verifySession(token, secret, nowMs = Date.now()) {
  if (!secret || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return null;

  const payload = parts.slice(0, 3).join(".");
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const received = parts[3];
  if (received.length !== expected.length) return null;

  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp * 1000 <= nowMs) return null;
  return { exp };
}

export function sessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export function parseCookies(header) {
  const out = {};
  if (!header || typeof header !== "string") return out;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    out[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}

export function readSessionToken(req) {
  return parseCookies(req.headers.cookie)[SESSION_COOKIE] || "";
}

export function isAuthenticated(req, secret) {
  return Boolean(verifySession(readSessionToken(req), secret));
}
