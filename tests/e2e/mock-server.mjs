import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "../../api/lib/auth.js";
import authHandler from "../../api/auth.js";
import casesHandler from "../../api/cases.js";
import publishHandler from "../../api/publish.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const dist = path.join(root, "dist");
const port = Number(process.env.PORT || 4173);

process.env.SESSION_SECRET = "e2e-session-secret";
process.env.ADMIN_PASSWORD_HASH = hashPassword("e2e-password");
process.env.GITHUB_TOKEN = "e2e-token";
process.env.GITHUB_REPO = "owner/repo";
process.env.GITHUB_BRANCH = "main";

const files = new Map();
let commitCounter = 0;
let shaCounter = 0;

function githubJson(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

global.fetch = async (url, options = {}) => {
  const parsed = new URL(url);
  if (parsed.hostname !== "api.github.com") throw new Error(`Unexpected network call: ${url}`);

  const method = options.method || "GET";
  const prefix = "/repos/owner/repo/contents/";
  const decodedPath = decodeURIComponent(parsed.pathname);
  if (!decodedPath.startsWith(prefix)) return githubJson(404, { message: "Not Found" });
  const filePath = decodedPath.slice(prefix.length);
  const accept = String(options.headers?.Accept || "");

  if (method === "GET") {
    if (files.has(filePath)) {
      const content = files.get(filePath);
      if (accept.includes("raw")) return new Response(content, { status: 200 });
      return githubJson(200, {
        sha: "sha-" + files.get(filePath).length,
        size: content.length,
        content: Buffer.from(content).toString("base64"),
      });
    }
    if (!filePath.includes(".")) {
      const directory = filePath.replace(/\/$/, "") + "/";
      const entries = [...files.keys()]
        .filter((key) => key.startsWith(directory))
        .map((key) => ({ type: "file", name: key.slice(directory.length), path: key, sha: "sha-entry" }));
      if (entries.length) return githubJson(200, entries);
    }
    return githubJson(404, { message: "Not Found" });
  }

  if (method === "PUT") {
    const body = JSON.parse(options.body || "{}");
    files.set(filePath, Buffer.from(body.content || "", "base64").toString("utf8"));
    commitCounter += 1;
    shaCounter += 1;
    return githubJson(200, {
      content: { sha: `sha-blob-${shaCounter}` },
      commit: { sha: `e2e-commit-${commitCounter}`, html_url: `https://github.com/owner/repo/commit/e2e-${commitCounter}` },
    });
  }

  if (method === "DELETE") {
    files.delete(filePath);
    commitCounter += 1;
    return githubJson(200, { commit: { sha: `e2e-commit-${commitCounter}` } });
  }

  return githubJson(405, { message: "Method Not Allowed" });
};

const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));

function matchesRule(source, pathname) {
  if (source === "/(.*)") return true;
  if (source === "/portfolio(.*)") return pathname.startsWith("/portfolio");
  if (source.endsWith("(.*)")) return pathname.startsWith(source.slice(0, -5));
  return pathname === source;
}

function headersFor(pathname) {
  const out = {};
  for (const rule of vercel.headers) {
    if (!matchesRule(rule.source, pathname)) continue;
    for (const header of rule.headers || []) out[header.key] = header.value;
  }
  if (out["Content-Security-Policy"]) {
    out["Content-Security-Policy"] = out["Content-Security-Policy"]
      .split(";")
      .map((part) => part.trim())
      .filter((part) => part && part !== "upgrade-insecure-requests")
      .join("; ");
  }
  return out;
}

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function resolveStatic(pathname) {
  const clean = decodeURIComponent(pathname.split("?")[0]);
  const candidates = [];
  if (clean === "/" || clean === "/index.html") candidates.push("index.html");
  else if (clean === "/studio" || clean === "/studio.html") candidates.push("studio.html");
  else if (clean === "/portfolio" || clean === "/portfolio/") {
    candidates.push("portfolio.html", path.join("portfolio", "index.html"));
  } else {
    const relative = clean.replace(/^\/+/, "");
    candidates.push(relative, `${relative}.html`, path.join(relative, "index.html"));
  }
  for (const candidate of candidates) {
    const full = path.join(dist, candidate);
    if (full.startsWith(dist) && fs.existsSync(full) && fs.statSync(full).isFile()) return full;
  }
  return null;
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 2_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : null);
      } catch {
        resolve(null);
      }
    });
    req.on("error", () => resolve(null));
  });
}

const apiRoutes = {
  "/api/auth": authHandler,
  "/api/cases": casesHandler,
  "/api/publish": publishHandler,
};

const server = http.createServer(async (req, res) => {
  const origin = `http://${req.headers.host || `localhost:${port}`}`;
  const url = new URL(req.url || "/", origin);

  for (const [key, value] of Object.entries(headersFor(url.pathname))) res.setHeader(key, value);
  if (url.pathname.startsWith("/api/")) res.setHeader("Cache-Control", "no-store");

  const handler = apiRoutes[url.pathname];
  if (handler) {
    const body = req.method === "POST" || req.method === "DELETE" ? await readJsonBody(req) : null;
    const mockReq = {
      method: req.method,
      headers: req.headers,
      query: Object.fromEntries(url.searchParams.entries()),
      body,
      socket: req.socket,
      on() {},
    };
    await handler(mockReq, res);
    return;
  }

  const file = resolveStatic(url.pathname);
  if (!file) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Not found");
    return;
  }

  const ext = path.extname(file).toLowerCase();
  res.statusCode = 200;
  res.setHeader("Content-Type", contentTypes[ext] || "application/octet-stream");
  if (url.pathname.startsWith("/assets/")) {
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  }
  fs.createReadStream(file).pipe(res);
});

server.listen(port, () => {
  console.log(`[e2e] mock server on http://localhost:${port}`);
});
