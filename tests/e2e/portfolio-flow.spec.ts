import { expect, test } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { asReturningVisitor, login } from "./helpers";

test.describe.configure({ mode: "serial" });

test("empty installation shows an honest standby state", async ({ page }) => {
  await asReturningVisitor(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/preparing its first transmission/i);
  await page.goto("/projects");
  await expect(page.getByText(/no transmissions yet/i)).toBeVisible();
});

test("console: profile, skill, media, draft project, publish, public site", async ({ page }) => {
  await login(page);

  // Profile
  await page.goto("/admin/profile");
  await page.getByRole("textbox", { name: "Full name", exact: true }).fill("Ada Lovelace");
  await page.getByRole("textbox", { name: "Professional title", exact: true }).fill("Analytical Engineer");
  await page.getByLabel("Headline").fill("Engines that compute more than numbers.");
  await page.getByLabel("Introduction").fill("I design calculating engines and write their programs.");
  await page.getByLabel("Primary label").fill("View projects");
  await page.getByLabel("Primary link").fill("/projects");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText(/profile saved/i)).toBeVisible();

  // Skill (also the technology catalogue)
  await page.goto("/admin/skills");
  await page.getByRole("button", { name: /new skill/i }).first().click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("TypeScript");
  await page.getByRole("button", { name: "Create skill" }).click();
  await expect(page.getByRole("cell", { name: "TypeScript", exact: true }).first()).toBeVisible();

  // Media upload
  await page.goto("/admin/media");
  await page.waitForLoadState("networkidle"); // ensure the uploader is hydrated
  const dir = mkdtempSync(path.join(tmpdir(), "atelier-e2e-"));
  const file = path.join(dir, "cover.png");
  await sharp({ create: { width: 320, height: 200, channels: 3, background: "#2b3140" } }).png().toFile(file);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose files" }).click();
  await (await chooser).setFiles(file);
  await expect(page.getByRole("button", { name: /cover\.webp/ })).toBeVisible();

  // Project: draft first
  await page.goto("/admin/projects/new");
  await page.waitForLoadState("networkidle");
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("Difference Engine");
  await page.getByRole("textbox", { name: "Summary", exact: true }).fill("A mechanical calculator for polynomial tables.");
  await page.getByRole("button", { name: "TypeScript" }).click();
  await page.getByRole("tab", { name: "Case study" }).click();
  await page.locator("#cs-overview").getByRole("button", { name: "Add block" }).click();
  await page.getByRole("menuitem", { name: "Paragraph" }).click();
  await page.locator("#cs-overview").getByLabel("Paragraph text").fill("Built to eliminate **human error** in printed tables.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/projects\/[a-z0-9]+$/);

  // Draft is not public
  await expectProjectNotPublic(page, "difference-engine");

  // Publish
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Project published.")).toBeVisible();

  // Public site reflects it immediately (tag revalidation)
  await asReturningVisitor(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ada");
  await expect(page.getByRole("link", { name: /difference engine/i }).first()).toBeVisible();
  await page.goto("/projects/difference-engine");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Difference Engine");
  await expect(page.getByText("human error")).toBeVisible();
  await expect(page.getByText("TypeScript").first()).toBeVisible();
  await page.goto("/skills");
  await expect(page.getByRole("button", { name: /TypeScript: 1 published projects/ })).toBeVisible();
});

test("contact submission is stored and appears in the inbox", async ({ page }) => {
  await asReturningVisitor(page);
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Charles Babbage");
  await page.getByLabel("Email").fill("charles@example.com");
  await page.getByLabel("Subject").fill("Collaboration");
  await page.getByLabel("Message").fill("Shall we build the Analytical Engine together?");
  await page.waitForTimeout(3200); // the form rejects submissions faster than a human could type
  await page.getByRole("button", { name: /transmit message/i }).click();
  await expect(page.getByText("Transmission received.")).toBeVisible();

  await login(page);
  await page.goto("/admin/inbox");
  await page.getByRole("link", { name: /charles babbage/i }).click();
  await expect(page.getByRole("heading", { name: "Collaboration" })).toBeVisible();
  await expect(page.getByText("Email not configured", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Archived.")).toBeVisible();
});

test("analytics record real visits", async ({ page }) => {
  await asReturningVisitor(page);
  await page.goto("/projects/difference-engine");
  await page.waitForTimeout(1000);
  await login(page);
  await page.goto("/admin/analytics");
  await expect(page.getByText("Most viewed projects")).toBeVisible();
  await expect(page.getByRole("link", { name: "Difference Engine" })).toBeVisible();
});

test("unpublishing removes the project from the public site", async ({ page }) => {
  await login(page);
  await page.goto("/admin/projects");
  await page.getByRole("button", { name: /actions for difference engine/i }).click();
  await page.getByRole("menuitem", { name: "Unpublish" }).click();
  await expect(page.getByText(/unpublished/i)).toBeVisible();
  await expectProjectNotPublic(page, "difference-engine");
});

/** A non-public project: the API answers 404 and the site renders the noindex "no carrier" page. */
async function expectProjectNotPublic(page: import("@playwright/test").Page, slug: string) {
  const res = await page.request.get(`/api/public/projects/${slug}`);
  expect(res.status()).toBe(404);
  const probe = await page.context().newPage();
  await probe.goto(`/projects/${slug}`);
  await expect(probe.getByText("NO CARRIER")).toBeVisible();
  await expect(probe.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await probe.close();
}
