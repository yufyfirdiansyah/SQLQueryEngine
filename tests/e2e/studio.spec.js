import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PASSWORD = "e2e-password";

async function login(page) {
  await page.goto("/studio");
  await page.getByLabel("Owner password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Publish a case study" })).toBeVisible();
}

test("rejects a wrong password and accepts the owner password", async ({ page }) => {
  await page.goto("/studio");
  await page.getByLabel("Owner password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator(".studio-status.is-error")).toContainText("Incorrect password");

  await page.getByLabel("Owner password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Publish a case study" })).toBeVisible();
  await expect(page.locator(".studio-status")).toHaveText("");
});

test("publishes, keeps the session on reload and unpublishes", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());
  await login(page);

  await page.getByRole("textbox", { name: "Title", exact: true }).fill("E2E publish check");
  await expect(page.getByLabel("Slug")).toHaveValue("e2e-publish-check");
  await page.getByLabel("Summary").fill("A summary created by the end-to-end suite for the studio flow.");
  await page.getByLabel("Tags").fill("E2E, Studio");
  await page.getByRole("textbox", { name: "SQL query 1", exact: true }).fill("SELECT region, COUNT(*) FROM sales GROUP BY region;");
  await page.getByRole("button", { name: "Add query" }).click();
  await page.getByRole("textbox", { name: "SQL query 2", exact: true }).fill("SELECT 1 AS second_query;");

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".studio-status.is-ok")).toContainText("Published e2e-publish-check");
  await expect(page.locator(".studio-case-title")).toContainText("E2E publish check");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Publish a case study" })).toBeVisible();
  await expect(page.locator(".studio-case-title")).toContainText("E2E publish check");

  const published = page.locator('[data-published-list] .studio-case', { hasText: "E2E publish check" });
  await published.click();
  await expect(page.locator(".query-block")).toHaveCount(2);
  await page.getByRole("button", { name: "Unpublish" }).click();
  await expect(published).toHaveCount(0);
});

test("validates the payload before publishing", async ({ page }) => {
  await login(page);
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("x");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".studio-status.is-error")).toContainText("at least 3");
});

test("signs out", async ({ page }) => {
  await login(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to publish" })).toBeVisible();
});

test("login page has no serious accessibility violations", async ({ page }) => {
  await page.goto("/studio");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter((item) => item.impact === "serious" || item.impact === "critical");
  expect(serious.map((item) => `${item.id}: ${item.help}`)).toEqual([]);
});

test("saves a draft in the browser and publishes it later", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());
  await login(page);
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("Draft check");
  await page.getByLabel("Summary").fill("A draft created by the end-to-end suite for the studio flow.");
  await page.getByRole("textbox", { name: "SQL query 1", exact: true }).fill("SELECT 1 AS draft_value;");

  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.locator('[data-drafts-list] .studio-case')).toHaveCount(1);
  await expect(page.locator(".studio-status.is-ok")).toContainText("Draft saved");

  await page.reload();
  const draft = page.locator('[data-drafts-list] .studio-case', { hasText: "Draft check" });
  await expect(draft).toHaveCount(1);
  await draft.click();
  await expect(page.getByRole("textbox", { name: "SQL query 1", exact: true })).toHaveValue("SELECT 1 AS draft_value;");

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".studio-status.is-ok")).toContainText("Published draft-check");
  await expect(page.locator('[data-drafts-list] .studio-case')).toHaveCount(0);

  await page.locator('[data-published-list] .studio-case', { hasText: "Draft check" }).click();
  await page.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.locator('[data-drafts-list] .studio-case', { hasText: "Draft check" })).toHaveCount(1);
});
