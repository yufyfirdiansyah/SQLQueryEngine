import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("portfolio index is prerendered with SEO metadata", async ({ page }) => {
  await page.goto("/portfolio");
  await expect(page.locator("h1")).toHaveText("SQL case studies");
  expect(await page.locator(".card").count()).toBeGreaterThanOrEqual(2);
  await expect(page.locator(".card", { hasText: "Expiry gravity <test>" })).toHaveCount(1);

  const meta = await page.evaluate(() => ({
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
    description: document.querySelector('meta[name="description"]')?.getAttribute("content"),
    ogType: document.querySelector('meta[property="og:type"]')?.getAttribute("content"),
    jsonLd: document.querySelector('script[type="application/ld+json"]')?.textContent,
  }));
  expect(meta.canonical).toContain("/portfolio");
  expect(meta.description).toBeTruthy();
  expect(meta.ogType).toBe("website");
  expect(JSON.parse(meta.jsonLd)["@type"]).toBe("CollectionPage");
});

test("case page escapes SQL and exposes structured data", async ({ page }) => {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });

  await page.goto("/portfolio/e2e-case");
  await expect(page.locator("h1")).toHaveText("Expiry gravity <test>");
  await expect(page.locator("pre code")).toContainText("<script>alert(1)</script>");
  await expect(page.locator("script:has-text('alert(1)')")).toHaveCount(0);

  const jsonLd = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(jsonLd["@type"]).toBe("CreativeWork");
  expect(jsonLd.keywords).toContain("FX");

  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
});

test("serves machine-readable case data, sitemap and robots", async ({ request }) => {
  const cases = await request.get("/portfolio/cases.json");
  expect(cases.ok()).toBe(true);
  const list = await cases.json();
  expect(list.some((item) => item.slug === "e2e-case")).toBe(true);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/portfolio/e2e-case");

  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /studio");
});

test("unknown case returns 404", async ({ request }) => {
  const response = await request.get("/portfolio/not-a-real-case");
  expect(response.status()).toBe(404);
});

test("portfolio has no serious accessibility violations", async ({ page }) => {
  await page.goto("/portfolio");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter((item) => item.impact === "serious" || item.impact === "critical");
  expect(serious.map((item) => `${item.id}: ${item.help}`)).toEqual([]);
});

test("serves migrated multi-query cases", async ({ request, page }) => {
  const list = await (await request.get("/portfolio/cases.json")).json();
  const slugs = list.map((item) => item.slug);
  expect(slugs).toContain("seduhcoffee-sales-analytics");
  expect(slugs).toContain("seduhcoffee-revenue-profit");

  await page.goto("/portfolio/seduhcoffee-sales-analytics");
  await expect(page.locator("h1")).toHaveText("SeduhCoffee sales analytics");
  await expect(page.locator("pre")).toHaveCount(21);
  await expect(page.locator(".result-table")).toHaveCount(21);
  await expect(page.locator(".result-table").first().locator("tbody tr").first()).toBeVisible();
  await expect(page.locator(".result-wrap").first()).toBeVisible();
  await expect(page.locator(".actions a").first()).toHaveAttribute(
    "href",
    "/?case=seduhcoffee-sales-analytics"
  );
  await expect(page.locator(".panel").first()).toContainText("Included dataset");
});
