import { afterAll, beforeEach } from "vitest";

/**
 * Integration tests run against a real PostgreSQL database (TEST_DATABASE_URL),
 * migrated with the project's migrations. Every test starts from empty tables.
 */
const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("TEST_DATABASE_URL is required for integration tests (a disposable database).");
if (!/test/i.test(url)) throw new Error("Refusing to run: TEST_DATABASE_URL must point to a database whose name contains 'test'.");
process.env.DATABASE_URL = url;
process.env.AUTH_SECRET ??= "integration-test-secret-integration-test-secret";
process.env.ANALYTICS_SALT ??= "integration-salt";
process.env.STORAGE_DRIVER = "local";
process.env.SITE_URL ??= "http://localhost:5173";
process.env.CORS_ORIGINS ??= "http://localhost:5173";
process.env.LOCAL_STORAGE_DIR ??= "./.test-storage";
delete process.env.RESEND_API_KEY;

const { db } = await import("~/db");
const { clearCache } = await import("~/cache");

const TABLES = [
  "AnalyticsEvent", "AuditLog", "Notification", "ContactActivity", "ContactMessage", "ProjectMedia", "ProjectTechnology",
  "Project", "ProjectCategory", "Skill", "SkillCategory", "Experience", "Education", "Certification", "Achievement",
  "Service", "Testimonial", "PageSection", "Page", "SocialLink", "NavigationItem", "Profile", "SiteSettings",
  "SeoSettings", "MediaAsset", "Session", "VerificationToken", "User", "RateLimit", "SystemConfig",
];

beforeEach(async () => {
  clearCache();
  await db.$executeRawUnsafe(`TRUNCATE ${TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`);
});

afterAll(async () => {
  await db.$disconnect();
});
