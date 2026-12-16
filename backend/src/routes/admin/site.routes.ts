import { Router } from "express";
import { z } from "zod";
import { adminOf, handle, param } from "../../http/handler";
import { requireRole } from "../../http/middleware";
import { AppError } from "../../errors";
import { db } from "../../db";
import { integrationStatus } from "../../env";
import { getProfileForEditor, getSettings, movePageSection, savePageMeta, savePageSection, saveProfile, saveSeoSettings, saveSiteSettings } from "../../services/site.service";
import { pageMetaSchema, pageSectionSchema, profileSchema, seoSettingsSchema, siteSettingsSchema } from "@shared/validation/site";
import { PAGE_KEYS, PAGE_REGISTRY, type PageKey, type SectionDef } from "@shared/content/sections";
import type { Request } from "express";

/** Profile, site settings, SEO settings, pages & sections. */
export const siteRouter = Router();


siteRouter.get("/profile", handle(null, "none", () => getProfileForEditor()));

siteRouter.put(
  "/profile",
  handle(z.object({ values: profileSchema }), "body", async ({ values }, req) => {
    await saveProfile(values, adminOf(req).user.id);
    return null;
  }),
);

siteRouter.get(
  "/settings",
  handle(null, "none", async () => {
    const { site, seo, ogPreview } = await getSettings();
    return { site, seo: seo ? { ...seo, ogImage: undefined } : null, ogPreview, integrations: integrationStatus() };
  }),
);

siteRouter.put(
  "/settings/site",
  requireRole("ADMIN"),
  handle(z.object({ values: siteSettingsSchema }), "body", async ({ values }, req) => {
    await saveSiteSettings(values, adminOf(req).user.id);
    return null;
  }),
);

siteRouter.put(
  "/settings/seo",
  requireRole("ADMIN"),
  handle(z.object({ values: seoSettingsSchema }), "body", async ({ values }, req) => {
    await saveSeoSettings(values, adminOf(req).user.id);
    return null;
  }),
);

function pageKeyOf(req: Request): PageKey {
  const key = param(req, "key") as PageKey;
  if (!PAGE_KEYS.includes(key)) throw new AppError("NOT_FOUND", "Unknown page.");
  return key;
}

/** Sections merged with registry defaults, in display order (what the Pages editor shows). */
siteRouter.get(
  "/pages/:key",
  handle(null, "none", async (_i, req) => {
    const key = pageKeyOf(req);
    const def = PAGE_REGISTRY[key];
    const page = await db.page.findUnique({ where: { key }, include: { sections: true } });
    const sections = Object.entries(def.sections as Record<string, SectionDef>)
      .map(([sectionKey, s], i) => {
        const row = page?.sections.find((r) => r.key === sectionKey);
        return {
          key: sectionKey,
          label: s.label,
          description: s.description,
          cta: Boolean(s.cta),
          eyebrow: row ? (row.eyebrow ?? "") : (s.defaults.eyebrow ?? ""),
          heading: row ? (row.heading ?? "") : (s.defaults.heading ?? ""),
          body: row ? (row.body ?? "") : (s.defaults.body ?? ""),
          ctaLabel: row ? (row.ctaLabel ?? "") : (s.defaults.ctaLabel ?? ""),
          ctaHref: row ? (row.ctaHref ?? "") : (s.defaults.ctaHref ?? ""),
          visible: row?.visible ?? true,
          saved: Boolean(row),
          sortOrder: row?.sortOrder ?? i,
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return { key, sections, meta: { seoTitle: page?.seoTitle ?? "", seoDescription: page?.seoDescription ?? "", noIndex: page?.noIndex ?? false } };
  }),
);

siteRouter.put(
  "/pages/:key/sections/:section",
  handle(z.object({ values: pageSectionSchema }), "body", async ({ values }, req) => {
    await savePageSection(values, adminOf(req).user.id);
    return null;
  }),
);

siteRouter.post(
  "/pages/:key/sections/:section/move",
  handle(z.object({ direction: z.enum(["up", "down"]) }), "body", async ({ direction }, req) => {
    await movePageSection(pageKeyOf(req), param(req, "section"), direction, adminOf(req).user.id);
    return null;
  }),
);

siteRouter.put(
  "/pages/:key/meta",
  handle(z.object({ values: pageMetaSchema }), "body", async ({ values }, req) => {
    await savePageMeta(values, adminOf(req).user.id);
    return null;
  }),
);
