// Runs after portfolio-flow.spec.ts (alphabetical), so pages are checked with real content present.
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { asReturningVisitor, login } from "./helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const path of ["/", "/projects", "/experience", "/skills", "/contact", "/admin/login"]) {
  test(`no WCAG A/AA violations on ${path}`, async ({ page }) => {
    await asReturningVisitor(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).withTags(TAGS).exclude("canvas").analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} — ${v.help}`)).toEqual([]);
  });
}

test("console pages have no WCAG A/AA violations", async ({ page }) => {
  await login(page);
  for (const path of ["/admin", "/admin/projects", "/admin/projects/new", "/admin/profile", "/admin/media", "/admin/inbox", "/admin/settings"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    expect(results.violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")} — ${v.help}`)).toEqual([]);
  }
});

test("keyboard: skip link and tuner are reachable without a mouse", async ({ page }) => {
  await asReturningVisitor(page);
  await page.goto("/projects");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); // client-rendered: wait for the page
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toBeVisible();
});
