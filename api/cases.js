import { methodNotAllowed, sendJson } from "./lib/http.js";
import { isAuthenticated } from "./lib/session.js";
import { GitHubError, getFile, listFiles } from "./lib/github.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res, "GET");

  const secret = process.env.SESSION_SECRET;
  if (!secret || !isAuthenticated(req, secret)) {
    return sendJson(res, 401, { error: "Sign in first." });
  }

  try {
    const files = await listFiles("portfolio/cases");
    const cases = [];
    for (const file of files) {
      const data = await getFile(file.path, { raw: true });
      if (!data) continue;
      try {
        cases.push(JSON.parse(data.content));
      } catch {
        /* skip malformed case files */
      }
    }
    cases.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return sendJson(res, 200, { cases });
  } catch (error) {
    if (error instanceof GitHubError) {
      return sendJson(res, error.status, { error: error.message });
    }
    return sendJson(res, 500, { error: "Could not read published cases." });
  }
}
