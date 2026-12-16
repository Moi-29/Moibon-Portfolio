import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run the real stack: the built Express API (backend/dist) on API_PORT
 * against a dedicated, migrated database (E2E_DATABASE_URL), and the built SPA served by
 * `vite preview` on E2E_PORT, which proxies /api, /media, robots and sitemap to the API.
 * Global setup empties the database and provisions one administrator.
 * Set PLAYWRIGHT_CHROME_PATH to use an installed Chrome instead of the bundled browser.
 */
const PORT = Number(process.env.E2E_PORT ?? 3200);
const API_PORT = Number(process.env.E2E_API_PORT ?? 4100);
const BASE = `http://localhost:${PORT}`;
const chrome = process.env.PLAYWRIGHT_CHROME_PATH;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: BASE,
    trace: "retain-on-failure",
    launchOptions: chrome ? { executablePath: chrome, args: ["--no-sandbox"] } : undefined,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /responsive\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /responsive\.spec\.ts/ },
  ],
  webServer: [
    {
      command: "node dist/server.js",
      cwd: "backend",
      url: `http://localhost:${API_PORT}/api/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        PORT: String(API_PORT),
        DATABASE_URL: process.env.E2E_DATABASE_URL ?? "",
        AUTH_SECRET: process.env.AUTH_SECRET ?? "e2e-secret-e2e-secret-e2e-secret-e2e-secret",
        SITE_URL: BASE,
        CORS_ORIGINS: BASE,
        STORAGE_DRIVER: "local",
        LOCAL_STORAGE_DIR: "./.e2e-storage",
        ANALYTICS_SALT: "e2e-salt",
        PUBLIC_CACHE_TTL_MS: "0",
        NODE_ENV: "production",
      },
    },
    {
      command: `npx vite preview --port ${PORT}`,
      cwd: "frontend",
      url: `${BASE}/admin/login`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}`, PREVIEW_PORT: String(PORT) },
    },
  ],
});
