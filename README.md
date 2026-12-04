# SQL Query Studio

Client-first SQL notebook for Excel, CSV and Google Sheets. Built for [yufy.info](https://yufy.info) tools.

Everything runs in the browser: imported data stays on the device, and the session is cleared when the tab closes. Projects are exported as `.sqlproj.json` + `.md` files.

## Stack

- Vite 6 + vanilla ES modules (no UI framework)
- Tailwind CSS (compiled, no CDN)
- Vitest (unit) + Playwright (e2e)
- ESLint + Prettier
- Self-hosted fonts (Inter, JetBrains Mono), icons (SVG sprite), `xlsx` and `alasql` vendor files

## Structure

```
index.html            public tool
studio.html           owner studio (login, publish, unpublish)
portfolio/cases/      published case studies (source of truth, committed by Studio)
public/datasets/      sanitized datasets shipped with the site
src/
  main.js             tool entry
  config/             tokens, strings, limits
  core/               state, engine, projects, files, session, auth
  ui/                 header, sidebar, notebook, modal, toast, dom
  features/           import, export, portfolio
  styles/app.css      Tailwind layers + component classes
api/                  Vercel functions (auth, publish) — phase 4
scripts/              build helpers (portfolio prerender) — phase 4
public/               fonts, js vendor, icons (copied as-is)
legacy/               previous single-file build (reference)
tests/                unit + e2e
```

## Scripts

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # dist/
npm run preview    # preview production build
npm run lint
npm test
npm run test:e2e   # requires: npx playwright install chromium
```

`test:e2e` builds the site with a fixture case, starts `tests/e2e/mock-server.mjs`
(real API handlers with a stubbed GitHub API), then runs desktop + mobile projects.

## Design tokens

| Token | Value |
| --- | --- |
| Background | `#0B0C0A` |
| Surface | `#121A16` |
| Border | `rgba(255,255,255,.10)` |
| Text | `#EDEAE2` |
| Muted | `#9DA9A2` |
| Accent | `#E5B93E` |
| Danger | `#EF4444` |
| Radius | 8px windows, 6px controls |
| Sans | Inter 400/600 |
| Mono | JetBrains Mono 400 |

## Roadmap

1. **Phase 1 — scaffold**: Vite, Tailwind tokens, local assets, lint/test, shell UI. _Done._
2. **Phase 2 — modules**: central store, session persistence, editable notebook cells, responsive shell. _Done._
3. **Phase 3 — SQL engine**: Excel/CSV/Google Sheet import, AlaSQL queries, escaped result tables, CSV/JSON export, project save/load (JSON + Markdown). _Done._
4. **Phase 4 — owner studio**: password login with signed HttpOnly cookie, publish/unpublish via GitHub Contents API, prerendered static portfolio, sitemap/robots, Open Graph and JSON-LD. _Done._
5. **Phase 5 — hardening**: security headers, CSP, client limits, accessibility, Playwright e2e + axe audits. _Done._
6. **Phase 6 — portfolio publishing**: multi-query cases, bundled datasets, "Open project in tool" deep links, legacy project migration. _Done._
7. **Phase 7 — results and drafts**: query results rendered on static case pages (computed at build), browser drafts, owner New/Delete actions on the portfolio. _Done._

## Publishing

`/studio` signs in with a password, then commits one JSON file per case to
`portfolio/cases/<slug>.json` through the GitHub Contents API. Every commit
triggers a Vercel rebuild; `scripts/build-portfolio.mjs` prerenders:

- `/portfolio` ? index of published cases
- `/portfolio/<slug>` ? static case page (SQL, source, OG tags, JSON-LD)
- `/portfolio/cases.json` ? machine-readable list used by Studio
- `/sitemap.xml` and `/robots.txt`

Run `npm run build` to preview the prerendered site with `npm run preview`.

Cases can bundle a dataset instead of a Google Sheet. The tool loads it from
`/?case=<slug>`, fills every query and connects the data automatically.

Portfolio pages are static: `npm run build` runs every query against the bundled
dataset and renders the full result table (scrollable). Results larger than
2,000 rows are written to `dist/portfolio/results/` and loaded via "Show all".

### Drafts and owner actions

- Studio saves drafts in the current browser (`localStorage`); while the GitHub
  repository is public this keeps unpublished work private.
- Publish moves a draft into `portfolio/cases/` and removes the local draft.
- Owners see **New case** and **Move to drafts** on portfolio pages; the action
  stores the case as a local draft, then removes it from GitHub.
- Drafts can be published or deleted from Studio.

### Datasets

- `npm run dataset:prepare` downloads the source sheet, keeps the four analysis
  tabs, removes personal identifiers and free-text reviews, and writes
  `public/datasets/seduhcoffee-public.xlsx` plus a manifest.
- The script fails if a forbidden column survives, so personal data cannot be
  published by accident.
- Re-run it only when the source sheet changes; the site then serves the new
  snapshot.

### Legacy migration

`node scripts/migrate-legacy.mjs` reads `legacy-projects.json` (exported from the
old single-file app, gitignored) and writes the migrated cases under
`portfolio/cases/`. Titles are translated to English and both SeduhCoffee
projects point at the bundled dataset.

## Environment (Vercel, Production)

Never commit these values.

```
ADMIN_PASSWORD_HASH   # generate with: npm run hash-password -- "your-password"
SESSION_SECRET        # random 32+ bytes (the script prints one)
GITHUB_TOKEN          # fine-grained token, contents:write on this repo only
GITHUB_REPO           # yufyfirdiansyah/SQLQueryEngine
GITHUB_BRANCH         # main
SITE_URL              # https://sql-query-engine.vercel.app (canonical origin)
```

Session cookies are `HttpOnly`, `Secure`, `SameSite=Strict` and expire after
8 hours. Login attempts are rate limited per IP. Publish/unpublish require a
valid session and a same-origin request. Public visitors can only read the
published case files.

### Security notes

- CSP is scoped per route: `/` (tool) needs `'unsafe-eval'` because AlaSQL
  compiles SQL with the `Function` constructor; `/portfolio` and `/studio`
  stay strict (`script-src 'self'`).
- `connect-src` only allows Google Sheets in addition to `'self'`; no other
  outbound requests are made by the browser.
- Limits: 10 MB spreadsheet, 250k rows per sheet, 50 cells, 500-row preview,
  20k characters per query, 1 MB project file.

## Tests

```bash
npm run lint
npm test           # unit (Vitest)
npm run test:e2e   # end-to-end + axe accessibility audits
```

## License notes

`xlsx` (SheetJS) and `alasql` are vendored under their respective licenses; see their upstream repositories.
