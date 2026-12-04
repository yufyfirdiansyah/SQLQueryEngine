import { expect, test } from "@playwright/test";

const PASSWORD = "e2e-password";

async function login(page) {
  await page.goto("/studio");
  await page.getByLabel("Owner password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Publish a case study" })).toBeVisible();
}

test("owner can move a case to drafts from the portfolio", async ({ page }) => {
  await login(page);
  await page.goto("/portfolio/seduhcoffee-revenue-profit");

  await expect(page.locator(".admin-bar")).toBeVisible();
  await page.locator(".admin-bar").getByRole("button", { name: "Move to drafts" }).click();
  await page.locator(".admin-modal .admin-btn.danger").click();
  await expect(page.locator(".admin-modal")).toContainText("Case moved to drafts");

  const drafts = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem("sqlstudio.owner.drafts") || "[]")
  );
  expect(drafts.some((item) => item.slug === "seduhcoffee-revenue-profit")).toBe(true);
});

test("visitors do not see owner actions", async ({ page }) => {
  await page.goto("/portfolio");
  await page.waitForTimeout(500);
  await expect(page.locator(".admin-bar")).toHaveCount(0);
});
