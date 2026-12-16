import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("authentication boundaries", () => {
  test("console routes redirect anonymous visitors to sign in", async ({ page }) => {
    await page.goto("/admin/projects");
    await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fprojects/);
  });

  test("invalid credentials are rejected with a generic message", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill("e2e-admin@example.test");
    await page.getByLabel("Password").fill("definitely-wrong");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /incorrect email or password/i })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("sign in and sign out", async ({ page }) => {
    await login(page);
    await page.getByRole("button", { name: /account menu/i }).click();
    await page.getByRole("menuitem", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("API mutations require a session", async ({ request }) => {
    const res = await request.post("/api/admin/media/upload", { headers: { origin: "http://localhost:3200" }, multipart: { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } });
    expect(res.status()).toBe(401);
    const cross = await request.post("/api/admin/media/upload", { headers: { origin: "https://evil.example" }, multipart: { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } });
    expect(cross.status()).toBe(403);
  });

  test("security headers are present on the site and the API", async ({ request }) => {
    const site = (await request.get("/")).headers();
    expect(site["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(site["content-security-policy"]).toContain("script-src 'self'");
    expect(site["x-frame-options"]).toBe("DENY");
    expect(site["x-content-type-options"]).toBe("nosniff");
    expect(site["x-powered-by"]).toBeUndefined();
    const api = (await request.get("/api/public/chrome")).headers();
    expect(api["content-security-policy"]).toContain("default-src 'none'");
    expect(api["x-content-type-options"]).toBe("nosniff");
    expect(api["x-powered-by"]).toBeUndefined();
  });

  test("the session cookie is httpOnly and SameSite=Lax", async ({ page }) => {
    await login(page);
    const cookie = (await page.context().cookies()).find((c) => c.name === "atelier_session");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("Lax");
  });
});
