const API_ROOT = "https://api.github.com";

export class GitHubError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = "GitHubError";
    this.status = status;
  }
}

function config() {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;
  const branch = process.env.GITHUB_BRANCH || "main";
  if (!token) throw new GitHubError("Publishing is not configured: GITHUB_TOKEN is missing.", 503);
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    throw new GitHubError("Publishing is not configured: GITHUB_REPO is invalid.", 503);
  }
  return { token, repo, branch };
}

async function request(path, options = {}) {
  const { token } = config();
  const response = await fetch(`${API_ROOT}${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "sql-query-studio",
      ...(options.headers || {}),
    },
  });

  if (response.status === 404) return null;
  if (!response.ok) {
    let detail = "";
    try {
      const body = await response.json();
      detail = body?.message ? ` (${body.message})` : "";
    } catch {
      detail = "";
    }
    throw new GitHubError(`GitHub rejected the request${detail}.`, response.status === 401 || response.status === 403 ? 403 : 502);
  }
  return response;
}

export function githubConfigured() {
  return Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_REPO);
}

export async function getFile(path, { raw = false } = {}) {
  const { repo, branch } = config();
  const query = `?ref=${encodeURIComponent(branch)}`;
  const response = await request(`/repos/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, "/")}${query}`, {
    headers: raw ? { Accept: "application/vnd.github.raw+json" } : {},
  });
  if (!response) return null;
  if (raw) return { content: await response.text() };
  const data = await response.json();
  return { sha: data.sha, content: data.content, size: data.size };
}

export async function putFile(path, content, message) {
  const { repo, branch } = config();
  const existing = await getFile(path);
  const body = {
    message,
    content: Buffer.from(content, "utf8").toString("base64"),
    branch,
    ...(existing?.sha ? { sha: existing.sha } : {}),
  };
  const response = await request(`/repos/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, "/")}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  return {
    sha: data.content?.sha || null,
    commit: data.commit?.sha || null,
    url: data.commit?.html_url || null,
  };
}

export async function deleteFile(path, message) {
  const { repo, branch } = config();
  const existing = await getFile(path);
  if (!existing?.sha) return false;
  await request(`/repos/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, "/")}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, sha: existing.sha, branch }),
  });
  return true;
}

export async function listFiles(directory) {
  const { repo, branch } = config();
  const response = await request(
    `/repos/${repo}/contents/${encodeURIComponent(directory).replace(/%2F/g, "/")}?ref=${encodeURIComponent(branch)}`
  );
  if (!response) return [];
  const data = await response.json();
  if (!Array.isArray(data)) return [];
  return data
    .filter((item) => item.type === "file" && item.name.endsWith(".json"))
    .map((item) => ({ name: item.name, path: item.path, sha: item.sha }));
}
