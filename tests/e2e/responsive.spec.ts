import { expect, test } from "@playwright/test";
import { asReturningVisitor } from "./helpers";

test("mobile navigation opens, navigates and closes", async ({ page }) => {
  await asReturningVisitor(page);
  await page.goto("/contact");
  await page.getByRole("button", { name: /open navigation/i }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("link", { name: /projects/i }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("no horizontal overflow on small screens", async ({ page }) => {
  await asReturningVisitor(page);
  for (const path of ["/", "/projects", "/contact", "/admin/login"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
});

test("mobile pages have no WCAG A/AA violations", async ({ page }) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  await asReturningVisitor(page);
  for (const path of ["/", "/projects", "/contact"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).exclude("canvas").analyze();
    expect(r.violations.map((v) => `${path} ${v.id}`)).toEqual([]);
  }
});
