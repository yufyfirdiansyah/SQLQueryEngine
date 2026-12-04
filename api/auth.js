import { clientIp, methodNotAllowed, readBody, sameOrigin, sendJson } from "./lib/http.js";
import { isAuthenticated, signSession, sessionCookie, clearSessionCookie } from "./lib/session.js";
import { clearFailures, isRateLimited, registerFailure, verifyPassword } from "./lib/auth.js";

export default async function handler(req, res) {
  const secret = process.env.SESSION_SECRET;

  if (req.method === "GET") {
    return sendJson(res, 200, { authenticated: Boolean(secret && isAuthenticated(req, secret)) });
  }

  if (req.method === "POST") {
    if (!sameOrigin(req)) return sendJson(res, 403, { error: "Cross-site request blocked." });
    if (!secret) return sendJson(res, 503, { error: "Studio login is not configured (SESSION_SECRET)." });
    if (!process.env.ADMIN_PASSWORD_HASH) {
      return sendJson(res, 503, { error: "Studio login is not configured (ADMIN_PASSWORD_HASH)." });
    }

    const ip = clientIp(req);
    if (isRateLimited(ip)) {
      return sendJson(res, 429, { error: "Too many attempts. Try again in a few minutes." });
    }

    const body = await readBody(req);
    const password = String(body?.password ?? "");
    if (!password || !verifyPassword(password, process.env.ADMIN_PASSWORD_HASH)) {
      registerFailure(ip);
      return sendJson(res, 401, { error: "Incorrect password." });
    }

    clearFailures(ip);
    const { token, maxAge } = signSession(secret);
    return sendJson(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(token, maxAge) });
  }

  if (req.method === "DELETE") {
    return sendJson(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookie() });
  }

  return methodNotAllowed(res, "GET, POST, DELETE");
}
