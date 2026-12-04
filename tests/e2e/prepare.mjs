import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const casesDir = path.join(root, "portfolio", "cases");
const fixture = path.join(root, "tests", "e2e", "fixtures", "e2e-case.json");

fs.mkdirSync(casesDir, { recursive: true });
fs.copyFileSync(fixture, path.join(casesDir, "e2e-case.json"));

const { spawnSync } = await import("node:child_process");
const options = { cwd: root, stdio: "inherit" };

const vite = spawnSync(process.execPath, ["node_modules/vite/bin/vite.js", "build"], options);
if (vite.status !== 0) {
  fs.rmSync(path.join(casesDir, "e2e-case.json"), { force: true });
  process.exit(vite.status ?? 1);
}

const prerender = spawnSync(process.execPath, ["scripts/build-portfolio.mjs"], options);

fs.rmSync(path.join(casesDir, "e2e-case.json"), { force: true });

if (prerender.status !== 0) {
  process.exit(prerender.status ?? 1);
}
console.log("[e2e] build ready (fixture removed after prerender)");
