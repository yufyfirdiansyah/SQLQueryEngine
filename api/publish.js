import { methodNotAllowed, readBody, sameOrigin, sendJson } from "./lib/http.js";
import { isAuthenticated } from "./lib/session.js";
import { CaseError, casePath, normalizeCase, slugify } from "./lib/case.js";
import { GitHubError, deleteFile, getFile, putFile } from "./lib/github.js";

function requireSession(req, res) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || !isAuthenticated(req, secret)) {
    sendJson(res, 401, { error: "Sign in first." });
    return false;
  }
  return true;
}

export default async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "DELETE") return methodNotAllowed(res, "POST, DELETE");
  if (!requireSession(req, res)) return;
  if (!sameOrigin(req)) return sendJson(res, 403, { error: "Cross-site request blocked." });

  try {
    if (req.method === "DELETE") {
      const slug = slugify(req.query?.slug ?? "");
      if (!slug) return sendJson(res, 400, { error: "Missing slug." });
      const removed = await deleteFile(casePath(slug), `unpublish: ${slug}`);
      return sendJson(res, 200, { ok: true, removed });
    }

    const body = await readBody(req);
    const requestedSlug = slugify(body?.slug || body?.title || "");
    if (!requestedSlug) return sendJson(res, 400, { error: "Slug is required." });

    const record = normalizeCase(body);
    if (record.slug !== requestedSlug) {
      return sendJson(res, 400, { error: "Slug does not match the title." });
    }

    const path = casePath(record.slug);
    const existingFile = await getFile(path, { raw: true });
    let existing = null;
    if (existingFile) {
      try {
        existing = JSON.parse(existingFile.content);
      } catch {
        existing = null;
      }
    }
    if (existing?.createdAt) record.createdAt = existing.createdAt;

    const result = await putFile(
      path,
      `${JSON.stringify(record, null, 2)}\n`,
      `${existing ? "update" : "publish"}: ${record.slug}`
    );

    return sendJson(res, 200, {
      ok: true,
      slug: record.slug,
      updated: Boolean(existing),
      commit: result.commit,
      url: result.url,
    });
  } catch (error) {
    if (error instanceof CaseError) return sendJson(res, error.status, { error: error.message });
    if (error instanceof GitHubError) return sendJson(res, error.status, { error: error.message });
    return sendJson(res, 500, { error: "Publish failed. Try again." });
  }
}
