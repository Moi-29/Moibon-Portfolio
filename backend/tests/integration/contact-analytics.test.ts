import { describe, expect, it } from "vitest";
import { db } from "~/db";
import { submitContact } from "~/services/contact.service";
import { ingestEvent } from "~/services/analytics.service";
import { createProject } from "~/services/project.service";
import { projectSchema } from "@shared/validation/project";
import { makeUser, projectInput } from "../support/factories";

const now = Date.now();
const message = { name: "Ada", email: "ada@example.com", subject: "Hello", message: "A message long enough to pass validation.", website: "", startedAt: now - 10_000 };
const meta = { ip: "192.0.2.10", userAgent: "Mozilla/5.0 (Macintosh) Chrome/130", now };

describe("contact submissions", () => {
  it("stores the message with activity, a notification and an honest email state", async () => {
    const { id } = await submitContact(message, meta);
    const stored = await db.contactMessage.findUnique({ where: { id }, include: { activity: true } });
    expect(stored).toMatchObject({ status: "NEW", emailDelivery: "NOT_CONFIGURED" });
    expect(stored?.ipHash).not.toContain("192.0.2.10");
    expect(stored?.activity.map((a) => a.type)).toEqual(expect.arrayContaining(["received", "email.not_configured"]));
    expect(await db.notification.count({ where: { type: "contact.new" } })).toBe(1);
  });

  it("rejects bots: honeypot and instant submissions", async () => {
    await expect(submitContact({ ...message, website: "http://spam" }, meta)).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(submitContact({ ...message, startedAt: now - 500 }, meta)).rejects.toMatchObject({ code: "VALIDATION" });
    expect(await db.contactMessage.count()).toBe(0);
  });

  it("rate limits per IP", async () => {
    for (let i = 0; i < 4; i++) await submitContact(message, meta);
    await expect(submitContact(message, meta)).rejects.toMatchObject({ code: "RATE_LIMITED" });
    expect(await db.contactMessage.count()).toBe(4);
  });

  it("respects the contact form being closed", async () => {
    await db.siteSettings.create({ data: { id: "site", contactEnabled: false } });
    await expect(submitContact(message, meta)).rejects.toMatchObject({ code: "UNAVAILABLE" });
  });
});

describe("analytics ingestion", () => {
  const host = "example.com";
  const meta = { ip: "192.0.2.10", userAgent: "Mozilla/5.0 (Macintosh) Chrome/130", now: new Date() };
  it("records a view once per visitor and path within 30 minutes", async () => {
    expect(await ingestEvent({ type: "PAGE_VIEW", path: "/", referrer: "https://www.google.com/search?q=x" }, { ...meta, siteHost: host })).toBe("recorded");
    expect(await ingestEvent({ type: "PAGE_VIEW", path: "/" }, { ...meta, siteHost: host })).toBe("duplicate");
    expect(await ingestEvent({ type: "PAGE_VIEW", path: "/about" }, { ...meta, siteHost: host })).toBe("recorded");
    const e = await db.analyticsEvent.findFirst({ where: { path: "/" } });
    expect(e).toMatchObject({ referrerHost: "google.com", device: "DESKTOP" });
    expect(e?.visitorHash).not.toContain("192.0.2.10");
  });

  it("ignores bots, admin paths and drafts", async () => {
    expect(await ingestEvent({ type: "PAGE_VIEW", path: "/" }, { ...meta, userAgent: "Googlebot/2.1", siteHost: host })).toBe("ignored");
    expect(await ingestEvent({ type: "PAGE_VIEW", path: "/admin" }, { ...meta, siteHost: host })).toBe("ignored");
    const u = await makeUser();
    await createProject(projectSchema.parse(projectInput({ title: "Hidden" })), u.id);
    expect(await ingestEvent({ type: "PROJECT_VIEW", path: "/projects/hidden", projectSlug: "hidden" }, { ...meta, siteHost: host })).toBe("ignored");
    expect(await db.analyticsEvent.count()).toBe(0);
  });

  it("rotates the anonymous visitor hash daily", async () => {
    await ingestEvent({ type: "PAGE_VIEW", path: "/" }, { ...meta, siteHost: host, now: new Date("2026-01-01T10:00:00Z") });
    await ingestEvent({ type: "PAGE_VIEW", path: "/" }, { ...meta, siteHost: host, now: new Date("2026-01-02T10:00:00Z") });
    const hashes = await db.analyticsEvent.findMany({ select: { visitorHash: true } });
    expect(new Set(hashes.map((h) => h.visitorHash)).size).toBe(2);
  });
});
