import { expect, type Page } from "@playwright/test";
import { E2E_ADMIN } from "./global-setup";

export async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(E2E_ADMIN.email);
  await page.getByLabel("Password").fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

/** Skip the opening sequence for visitors (as a returning visitor would). */
export async function asReturningVisitor(page: Page) {
  await page.context().addCookies([{ name: "atelier_intro", value: "seen", domain: "localhost", path: "/" }]);
}
