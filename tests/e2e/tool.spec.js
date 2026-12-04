import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const csvPath = path.join(__dirname, "fixtures", "sales.csv");
const aggregate = "SELECT region, SUM(revenue) AS total FROM sales GROUP BY region ORDER BY total DESC;";

function collectErrors(page) {
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  return errors;
}

async function importCsv(page) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.click("#importFile")]);
  await chooser.setFiles(csvPath);
  await expect(page.locator(".table-card")).toHaveCount(1);
}

async function openPreview(page) {
  if (await page.locator("#tablesToggle").isVisible()) {
    await page.click("#tablesToggle");
    await page.locator(".drawer").waitFor();
    await page.locator(".drawer .table-card").first().click();
    await expect(page.locator(".drawer")).toHaveCount(0);
  } else {
    await page.locator(".table-card").first().click();
  }
}

test("imports a CSV, previews and runs queries", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");

  await importCsv(page);
  await expect(page.locator(".table-card .table-name").first()).toContainText("sales");
  await expect(page.locator(".table-card .badge").first()).toHaveText("5 rows");

  await openPreview(page);
  await expect(page.locator("[data-cell]")).toHaveCount(2);
  await expect(page.locator("[data-cell]").last().locator(".cell-sql")).toHaveValue(
    "SELECT * FROM sales LIMIT 10;"
  );

  await page.locator("[data-cell]").last().locator(".btn-run").click();
  await expect(page.locator("[data-cell]").last().locator(".result-table")).toBeVisible();
  await expect(page.locator("[data-cell]").last().locator(".result-table tbody tr")).toHaveCount(5);

  const firstCell = page.locator("[data-cell]").first();
  await firstCell.locator(".cell-title").fill("Revenue by region");
  await firstCell.locator(".cell-sql").fill(aggregate);
  await firstCell.locator(".cell-sql").press("Control+Enter");
  await expect(firstCell.locator(".result-table tbody tr")).toHaveCount(3);
  await expect(firstCell.locator(".result-table tbody tr").first()).toContainText("Asia");
  await expect(firstCell.locator(".result-table tbody tr").first()).toContainText("3900");

  await firstCell.locator(".cell-sql").fill("SELECT * FROM missing_table;");
  await firstCell.locator(".btn-run").click();
  await expect(firstCell.locator(".result-error")).toContainText("Query failed");

  expect(errors).toEqual([]);
});

test("keeps queries after a reload and exports CSV/JSON", async ({ page }) => {
  await page.goto("/");
  await importCsv(page);

  const firstCell = page.locator("[data-cell]").first();
  await firstCell.locator(".cell-title").fill("Revenue by region");
  await firstCell.locator(".cell-sql").fill(aggregate);
  await firstCell.locator(".btn-run").click();
  await expect(firstCell.locator(".result-table")).toBeVisible();
  await page.waitForTimeout(400);
  await page.reload();

  await expect(page.locator("[data-cell]").first().locator(".cell-title")).toHaveValue("Revenue by region");
  await expect(page.locator("[data-cell]").first().locator(".cell-sql")).toHaveValue(aggregate);
  await expect(page.locator(".table-card")).toHaveCount(0);

  await importCsv(page);
  await openPreview(page);
  const previewCell = page.locator("[data-cell]").last();
  await previewCell.locator(".btn-run").click();
  await previewCell.locator(".result-table").waitFor();

  const csvDownload = page.waitForEvent("download");
  await previewCell.getByRole("button", { name: "CSV" }).click();
  const csv = await csvDownload;
  expect(csv.suggestedFilename()).toBe("preview-sales.csv");

  const jsonDownload = page.waitForEvent("download");
  await previewCell.getByRole("button", { name: "JSON" }).click();
  expect((await jsonDownload).suggestedFilename()).toBe("preview-sales.json");
});

test("saves and reopens a project file", async ({ page }) => {
  await page.goto("/");
  await importCsv(page);
  const firstCell = page.locator("[data-cell]").first();
  await firstCell.locator(".cell-title").fill("Revenue by region");
  await firstCell.locator(".cell-sql").fill(aggregate);
  await page.waitForTimeout(400);

  const downloads = [];
  page.on("download", (download) => downloads.push(download));

  await page.getByRole("button", { name: "Save project" }).click();
  await page.locator(".modal").waitFor();
  await page.locator(".modal input").fill("E2E project");
  await page.locator(".modal .btn-primary").click();
  await expect.poll(() => downloads.length, { timeout: 10_000 }).toBe(2);

  const names = downloads.map((item) => item.suggestedFilename());
  expect(names).toContain("e2e-project.sqlproj.json");
  expect(names).toContain("e2e-project.md");

  const projectPath = path.join(os.tmpdir(), "e2e-project.sqlproj.json");
  await downloads.find((item) => item.suggestedFilename().endsWith(".json")).saveAs(projectPath);

  await firstCell.locator(".cell-sql").fill("SELECT 1;");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Open project" }).click(),
  ]);
  await chooser.setFiles(projectPath);

  await expect(page.locator("[data-cell]").first().locator(".cell-sql")).toHaveValue(aggregate);
  await expect(page.locator("[data-cell]").first().locator(".cell-title")).toHaveValue("Revenue by region");
});

test("has no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  await importCsv(page);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter((item) => item.impact === "serious" || item.impact === "critical");
  expect(serious.map((item) => `${item.id}: ${item.help}`)).toEqual([]);
});

test("mobile layout has no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await importCsv(page);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(390);
});

test("opens a published case with its bundled dataset", async ({ page }) => {
  await page.goto("/?case=seduhcoffee-revenue-profit");
  await expect(page.locator(".table-card")).toHaveCount(4, { timeout: 180_000 });
  await expect(page.locator("[data-cell]")).toHaveCount(2);
  await expect(page.locator("[data-cell]").first().locator(".cell-title")).toHaveValue("Total revenue");
  await expect(page.locator("[data-cell]").nth(1).locator(".cell-title")).toHaveValue("Total profit");

  await page.locator("[data-cell]").first().locator(".btn-run").click();
  await expect(page.locator("[data-cell]").first().locator(".result-table")).toBeVisible();
  await expect(page.locator("[data-cell]").first().locator(".result-table tbody tr")).toHaveCount(1);
});
