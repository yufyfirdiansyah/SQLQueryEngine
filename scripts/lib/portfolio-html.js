export const SITE_NAME = "SQL Query Studio";
export const OWNER = "Yufi Firdiansyah";
export const SITE_URL = (process.env.SITE_URL || "https://sql-query-engine.vercel.app").replace(/\/+$/, "");

const escapeMap = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => escapeMap[char]);
}

export function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

const CSS = `
:root{color-scheme:dark;--bg:#0b0c0a;--surface:#121a16;--surface2:#17211c;--line:rgba(255,255,255,.10);--line2:rgba(255,255,255,.18);--ink:#edeae2;--ink2:#c9c5ba;--muted:#9da9a2;--faint:#8a968f;--gold:#e5b93e;--gold-soft:rgba(229,185,62,.12);--gold-line:rgba(229,185,62,.3)}
@font-face{font-family:Inter;src:url(/fonts/inter-400.woff2) format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:Inter;src:url(/fonts/inter-600.woff2) format("woff2");font-weight:600;font-display:swap}
@font-face{font-family:"JetBrains Mono";src:url(/fonts/jetbrains-mono-400.woff2) format("woff2");font-weight:400;font-display:swap}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0}
body{background:var(--bg);color:var(--ink);font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;font-size:14px;line-height:1.6;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
a:focus-visible,button:focus-visible{outline:1px solid var(--gold);outline-offset:2px}
.wrap{max-width:960px;margin:0 auto;padding:0 20px}
.topbar{padding:14px 0;border-bottom:1px solid var(--line)}
.topbar>.wrap{display:flex;align-items:center;gap:14px;width:100%}
.brand{display:flex;align-items:center;gap:10px}
.brand-mark{display:grid;place-items:center;width:32px;height:32px;border-radius:7px;background:var(--gold);color:#141410;font-family:"JetBrains Mono",monospace;font-size:12px;font-weight:700;letter-spacing:.04em}
.brand-name{display:block;font-size:12.5px;font-weight:600;letter-spacing:-.01em}
.brand-sub{display:block;font-family:"JetBrains Mono",monospace;font-size:8px;text-transform:uppercase;letter-spacing:.16em;color:var(--faint)}
.nav{margin-left:auto;display:flex;align-items:center;gap:6px}
.nav a{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border:1px solid transparent;border-radius:6px;font-family:"JetBrains Mono",monospace;font-size:9px;text-transform:uppercase;letter-spacing:.12em;color:var(--muted)}
.nav a:hover{color:var(--ink);border-color:var(--line)}
.nav a.active{color:var(--gold);background:var(--gold-soft);border-color:var(--gold-line)}
.hero{padding:52px 0 28px;max-width:720px}
.kicker{font-family:"JetBrains Mono",monospace;font-size:9.5px;text-transform:uppercase;letter-spacing:.18em;color:var(--gold)}
h1{margin:10px 0 0;font-size:30px;line-height:1.15;letter-spacing:-.02em;font-weight:600}
h2{margin:0;font-size:15px;font-weight:600;letter-spacing:-.01em}
.lede{margin:12px 0 0;color:var(--muted);font-size:13px;max-width:64ch}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(272px,1fr));gap:14px;padding-bottom:8px}
.card{display:flex;flex-direction:column;gap:8px;padding:18px;border:1px solid var(--line);border-radius:8px;background:var(--surface);transition:border-color .15s,transform .15s}
.card:hover{border-color:var(--gold-line);transform:translateY(-1px)}
.card p{margin:0;color:var(--muted);font-size:12px}
.meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-family:"JetBrains Mono",monospace;font-size:8.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--faint)}
.tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:auto;padding-top:8px}
.tag{display:inline-flex;padding:2px 6px;border:1px solid var(--line);border-radius:4px;font-family:"JetBrains Mono",monospace;font-size:8px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.empty{padding:40px 20px;border:1px dashed var(--line);border-radius:9px;text-align:center;color:var(--muted)}
.article{padding:44px 0 0;max-width:760px}
.article h1{font-size:28px}
.article .summary{margin:14px 0 0;color:var(--ink2);font-size:14px;max-width:66ch}
.panel{margin:22px 0 0;padding:16px 18px;border:1px solid var(--line);border-radius:8px;background:var(--surface)}
.panel h2{font-size:11px;font-family:"JetBrains Mono",monospace;text-transform:uppercase;letter-spacing:.14em;color:var(--faint)}
.panel p{margin:8px 0 0;color:var(--muted);font-size:12px}
.panel a{color:var(--gold);text-decoration:underline;text-underline-offset:2px;word-break:break-all}
pre{margin:12px 0 0;padding:16px;border:1px solid var(--line);border-radius:6px;background:#0f1512;overflow-x:auto}
code{font-family:"JetBrains Mono",monospace;font-size:11.5px;line-height:1.7;color:var(--ink2)}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:26px}
.btn{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border:1px solid var(--line);border-radius:6px;font-family:"JetBrains Mono",monospace;font-size:9.5px;text-transform:uppercase;letter-spacing:.1em;color:var(--ink2)}
.btn:hover{border-color:var(--line2);color:var(--ink)}
.btn-primary{background:var(--gold);border-color:var(--gold);color:#141410;font-weight:600}
.btn-primary:hover{background:#f0cb5e;border-color:#f0cb5e;color:#141410}
.footer{margin-top:56px;border-top:1px solid var(--line);padding:16px 0 22px}
.footer>.wrap{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;font-family:"JetBrains Mono",monospace;font-size:8.5px;text-transform:uppercase;letter-spacing:.1em;color:var(--faint)}
.footer a{color:var(--muted);text-decoration:underline;text-underline-offset:2px}
.footer a:hover{color:var(--gold)}
.admin-bar{position:fixed;right:16px;bottom:16px;display:flex;gap:6px;z-index:50}
.admin-btn{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border:1px solid var(--gold-line);border-radius:6px;background:#141a13;color:var(--gold);font-family:"JetBrains Mono",monospace;font-size:9.5px;text-transform:uppercase;letter-spacing:.1em;cursor:pointer}
.admin-btn:hover{background:var(--gold-soft);border-color:var(--gold)}
.admin-btn.danger{border-color:rgba(239,68,68,.5);color:#fca5a5}
.admin-modal{position:fixed;inset:0;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65);z-index:60}
.admin-card{width:min(420px,100%);border:1px solid var(--line);border-radius:8px;background:var(--surface);padding:18px}
.admin-card h2{margin:0 0 8px;font-size:14px}
.admin-card p{margin:0 0 14px;color:var(--muted);font-size:12px}
.admin-actions{display:flex;justify-content:flex-end;gap:8px}
.result-block{margin:16px 0 0}
.result-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 0;font-family:"JetBrains Mono",monospace;font-size:8.5px;text-transform:uppercase;letter-spacing:.08em;color:var(--faint)}
.result-wrap{max-height:360px;overflow:auto;border:1px solid var(--line);border-radius:6px;background:#0f1512}
.result-table{width:100%;border-collapse:collapse;font-size:10.5px}
.result-table th{position:sticky;top:0;z-index:1;background:#131b16;padding:6px 9px;text-align:left;font-family:"JetBrains Mono",monospace;font-size:8px;text-transform:uppercase;letter-spacing:.08em;color:var(--faint);border-bottom:1px solid var(--line);white-space:nowrap}
.result-table td{padding:5px 9px;border-bottom:1px solid rgba(255,255,255,.05);color:var(--ink2);white-space:nowrap;font-variant-numeric:tabular-nums}
.result-table td.num{text-align:right;color:var(--ink)}
.result-table tr:hover td{background:rgba(255,255,255,.03)}
.result-empty{padding:8px 0;font-size:11px;color:var(--faint)}
@media (max-width:560px){h1{font-size:24px}.hero{padding:34px 0 22px}.card{padding:15px}.nav a span{display:none}}
`;

function head({ title, description, canonical, type = "website", jsonLd = null, extra = "" }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${esc(canonical)}" />
<meta name="theme-color" content="#0b0c0a" />
<meta property="og:type" content="${esc(type)}" />
<meta property="og:site_name" content="${esc(SITE_NAME)}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${esc(canonical)}" />
<meta name="twitter:card" content="summary" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml" />
<link rel="preload" href="/fonts/inter-400.woff2" as="font" type="font/woff2" crossorigin />
<link rel="preload" href="/fonts/jetbrains-mono-400.woff2" as="font" type="font/woff2" crossorigin />
<style>${CSS}</style>
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>` : ""}
${extra}
</head>
<body>`;
}

function header(active) {
  return `<header class="topbar"><div class="wrap" style="display:flex;align-items:center;gap:14px">
<a class="brand" href="/" aria-label="${esc(SITE_NAME)}">
<span class="brand-mark">YF</span>
<span><span class="brand-name">${esc(SITE_NAME)}</span><span class="brand-sub">Yufy.info / Tool</span></span>
</a>
<nav class="nav" aria-label="Sections">
<a href="/" class="${active === "tool" ? "active" : ""}">Tool</a>
<a href="/portfolio" class="${active === "portfolio" ? "active" : ""}">Portfolio</a>
<a href="/studio">Studio</a>
</nav>
</div></header>`;
}

function footer() {
  return `<footer class="footer"><div class="wrap">
<span>Built by <a href="https://yufy.info" rel="noopener">${OWNER}</a> · yufy.info</span>
<span>Runs in your browser. Nothing is uploaded.</span>
</div></footer>`;
}

function shell({ title, description, canonical, type, body, jsonLd, active, bodyAttrs = "" }) {
  const headHtml = head({ title, description, canonical, type, jsonLd }).replace(
    "<body>",
    bodyAttrs ? `<body ${bodyAttrs}>` : "<body>"
  );
  return `${headHtml}
${header(active)}
${body}
${footer()}
<script src="/portfolio-admin.js" defer></script>
<script src="/portfolio-results.js" defer></script>
</body>
</html>
`;
}

export function renderIndex(cases) {
  const title = `SQL case studies · ${OWNER}`;
  const description = "Curated SQL case studies: the question, the query and the result. Built by Yufi Firdiansyah.";
  const canonical = `${SITE_URL}/portfolio`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: canonical,
    author: { "@type": "Person", name: OWNER, url: "https://yufy.info" },
    hasPart: cases.map((item) => ({
      "@type": "CreativeWork",
      name: item.title,
      url: `${SITE_URL}/portfolio/${item.slug}`,
    })),
  };

  const cards = cases
    .map((item) => {
      const count = Array.isArray(item.notebook) && item.notebook.length ? item.notebook.length : 1;
      return `<a class="card" href="/portfolio/${esc(item.slug)}">
<span class="meta">${esc(formatDate(item.updatedAt || item.createdAt))} · ${count} quer${count === 1 ? "y" : "ies"}</span>
<h2>${esc(item.title)}</h2>
<p>${esc(item.summary)}</p>
<span class="tags">${item.tags.map((tag) => `<span class="tag">${esc(tag)}</span>`).join("")}</span>
</a>`;
    })
    .join("\n");

  const body = `<main class="wrap">
<section class="hero">
<div class="kicker">Portfolio</div>
<h1>SQL case studies</h1>
<p class="lede">Curated notebooks with the question, the query and the result. Every case runs entirely in your browser — bring the data, run the SQL, keep the insight.</p>
</section>
${cases.length ? `<section class="grid" aria-label="Case studies">${cards}</section>` : `<div class="empty">No published cases yet. New work appears here after it is published from Studio.</div>`}
</main>`;

  return shell({ title, description, canonical, type: "website", body, jsonLd, active: "portfolio" });
}

function sourceBlock(source) {
  if (!source || source.type === "none") {
    return `<div class="panel"><h2>Data source</h2><p>Data is not included. Ask for the dataset or rebuild it with the queries below.</p></div>`;
  }
  if (source.type === "dataset") {
    return `<div class="panel"><h2>Data source · Included dataset</h2><p>The dataset ships with this site and personal identifiers have been removed. Open the project in the tool to load it automatically.</p><p><a href="${esc(source.url)}">${esc(source.url)}</a></p></div>`;
  }
  if (source.type === "gsheet") {
    return `<div class="panel"><h2>Data source · Google Sheet</h2><p>Open the sheet, then connect it inside the tool with the same link.</p><p><a href="${esc(source.url)}" rel="noopener">${esc(source.url)}</a></p></div>`;
  }
  return `<div class="panel"><h2>Data source · Spreadsheet</h2><p>Source file: <strong>${esc(source.fileName)}</strong>. Import the same file into the tool, then run the queries below.</p></div>`;
}

function cellText(value) {
  if (value === null || value === undefined) return "?";
  return esc(value);
}

function renderResult(result) {
  if (!result) return "";
  const columns = Array.isArray(result.columns) ? result.columns : [];
  const rows = Array.isArray(result.rows) ? result.rows : [];
  let meta = `<div class="result-meta"><span>${result.totalRows ?? rows.length} row${(result.totalRows ?? rows.length) === 1 ? "" : "s"}</span>`;
  if (result.showAllUrl) {
    meta += `<button class="btn" type="button" data-show-all="${esc(result.showAllUrl)}">Show all results</button>`;
  }
  meta += "</div>";

  if (!columns.length) {
    return `<div class="result-block">${meta}<div class="result-empty">Statement executed without a result set.</div></div>`;
  }

  const head = columns.map((column) => `<th scope="col">${esc(column)}</th>`).join("");
  const body = rows
    .map((row) => {
      const cells = columns
        .map((column) => {
          const value = row[column];
          const numeric = typeof value === "number";
          return `<td class="${numeric ? "num" : ""}">${cellText(value)}</td>`;
        })
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");

  return `<div class="result-block">${meta}<div class="result-wrap"><table class="result-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div></div>`;
}

export function renderCase(item, results = null) {
  const title = `${item.title} · SQL case study`;
  const description = item.summary;
  const canonical = `${SITE_URL}/portfolio/${item.slug}`;
  const queries =
    Array.isArray(item.notebook) && item.notebook.length
      ? item.notebook
      : [{ title: "Query", sql: item.sql || "" }];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: item.title,
    headline: item.title,
    description: item.summary,
    url: canonical,
    datePublished: item.createdAt,
    dateModified: item.updatedAt,
    keywords: item.tags.join(", "),
    author: { "@type": "Person", name: OWNER, url: "https://yufy.info" },
  };

  const queryPanels = queries
    .map((query, index) => {
      const result = Array.isArray(results) ? results[index] : null;
      return `<div class="panel"><h2>${esc(query.title || `Query ${index + 1}`)}</h2><pre><code>${esc(query.sql)}</code></pre>${renderResult(result)}</div>`;
    })
    .join("\n");

  const body = `<main class="wrap">
<article class="article">
<div class="kicker">Case study</div>
<h1>${esc(item.title)}</h1>
<div class="meta" style="margin-top:12px">
<span>Updated ${esc(formatDate(item.updatedAt || item.createdAt))}</span>
<span>·</span>
<span>${queries.length} quer${queries.length === 1 ? "y" : "ies"}</span>
<span>·</span>
<span>${esc(item.tags.join(" · "))}</span>
</div>
<p class="summary">${esc(item.summary)}</p>
${sourceBlock(item.source)}
${queryPanels}
<div class="actions">
<a class="btn btn-primary" href="/?case=${encodeURIComponent(item.slug)}">Open project in tool</a>
<a class="btn" href="/portfolio">All case studies</a>
</div>
</article>
</main>`;

  return shell({
    title,
    description,
    canonical,
    type: "article",
    body,
    jsonLd,
    active: "portfolio",
    bodyAttrs: `data-case-slug="${esc(item.slug)}"`,
  });
}

export function renderSitemap(cases) {
  const urls = [
    { loc: `${SITE_URL}/`, priority: "1.0" },
    { loc: `${SITE_URL}/portfolio`, priority: "0.9" },
    ...cases.map((item) => ({ loc: `${SITE_URL}/portfolio/${item.slug}`, priority: "0.8" })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (item) => `  <url>
    <loc>${esc(item.loc)}</loc>
    <changefreq>monthly</changefreq>
    <priority>${item.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>
`;
}

export function renderRobots() {
  return `User-agent: *
Allow: /
Disallow: /studio
Disallow: /api/

Sitemap: ${SITE_URL}/sitemap.xml
`;
}
