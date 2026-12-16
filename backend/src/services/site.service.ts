import type { z } from "zod";
import { db } from "../db";
import { audit } from "../audit";
import { AppError } from "../errors";
import { invalidate, TAGS } from "../cache";
import { storage } from "../storage";
import { PAGE_REGISTRY, type PageKey } from "@shared/content/sections";
import { parseBlocks } from "@shared/content/blocks";
import type { pageMetaSchema, pageSectionSchema, profileSchema, seoSettingsSchema, siteSettingsSchema } from "@shared/validation/site";
import type { Prisma } from "~/generated/prisma/client";

// ── Profile ────────────────────────────────────────────────────────────────

export async function getProfileForEditor() {
  const p = await db.profile.findUnique({ where: { id: "profile" }, include: { portrait: true, cv: true } });
  const bio = parseBlocks(p?.bio);
  const blockIds = bio.flatMap((b) => (b.type === "image" ? [b.mediaId] : []));
  const blockMedia = blockIds.length ? await db.mediaAsset.findMany({ where: { id: { in: blockIds } } }) : [];
  const previews = Object.fromEntries(
    [p?.portrait, p?.cv, ...blockMedia].filter((m): m is NonNullable<typeof m> => Boolean(m)).map((m) => [m.id, { url: storage().publicUrl(m.key), filename: m.filename, kind: m.kind }]),
  );
  return { profile: p, bio, previews };
}

export async function saveProfile(input: z.output<typeof profileSchema>, actorId: string) {
  if (input.cvId) {
    const cv = await db.mediaAsset.findFirst({ where: { id: input.cvId, deletedAt: null } });
    if (!cv || cv.kind !== "DOCUMENT") throw new AppError("VALIDATION", "The CV must be a PDF from the media library.", { cvId: ["Choose a PDF document."] });
  }
  if (input.portraitId) {
    const img = await db.mediaAsset.findFirst({ where: { id: input.portraitId, deletedAt: null } });
    if (!img || img.kind !== "IMAGE") throw new AppError("VALIDATION", "The portrait must be an image.", { portraitId: ["Choose an image."] });
  }
  const data = { ...input, bio: input.bio as unknown as Prisma.InputJsonValue };
  await db.profile.upsert({ where: { id: "profile" }, create: { id: "profile", ...data }, update: data });
  await audit({ actorId, action: "profile.update", entity: "Profile", entityId: "profile" });
  invalidate(TAGS.profile);
}

// ── Site settings / SEO ────────────────────────────────────────────────────

export async function getSettings() {
  const [site, seo] = await Promise.all([db.siteSettings.findUnique({ where: { id: "site" } }), db.seoSettings.findUnique({ where: { id: "seo" }, include: { ogImage: true } })]);
  return { site, seo, ogPreview: seo?.ogImage ? { url: storage().publicUrl(seo.ogImage.key), filename: seo.ogImage.filename, kind: seo.ogImage.kind } : null };
}

export async function saveSiteSettings(input: z.output<typeof siteSettingsSchema>, actorId: string) {
  await db.siteSettings.upsert({ where: { id: "site" }, create: { id: "site", ...input }, update: input });
  await audit({ actorId, action: "settings.update", entity: "SiteSettings", entityId: "site", summary: input.maintenanceMode ? "maintenance mode ON" : undefined });
  invalidate(TAGS.settings);
}

export async function saveSeoSettings(input: z.output<typeof seoSettingsSchema>, actorId: string) {
  const data = { ...input, twitterHandle: input.twitterHandle ? `@${input.twitterHandle.replace(/^@/, "")}` : null };
  if (data.ogImageId) {
    const img = await db.mediaAsset.findFirst({ where: { id: data.ogImageId, deletedAt: null, kind: "IMAGE" } });
    if (!img) throw new AppError("VALIDATION", "The social image must be an image from the library.", { ogImageId: ["Choose an image."] });
  }
  await db.seoSettings.upsert({ where: { id: "seo" }, create: { id: "seo", ...data }, update: data });
  await audit({ actorId, action: "seo.update", entity: "SeoSettings", entityId: "seo" });
  invalidate(TAGS.seo);
}

// ── Pages & sections ───────────────────────────────────────────────────────

async function ensurePage(key: PageKey, tx: Prisma.TransactionClient) {
  return tx.page.upsert({ where: { key }, create: { key, title: PAGE_REGISTRY[key].title }, update: {} });
}

export async function savePageSection(input: z.output<typeof pageSectionSchema>, actorId: string) {
  const def = PAGE_REGISTRY[input.pageKey];
  const keys = Object.keys(def.sections);
  if (!keys.includes(input.sectionKey)) throw new AppError("VALIDATION", "Unknown section.");
  const { pageKey, sectionKey, ...data } = input;
  await db.$transaction(async (tx) => {
    const page = await ensurePage(pageKey, tx);
    await tx.pageSection.upsert({
      where: { pageId_key: { pageId: page.id, key: sectionKey } },
      create: { pageId: page.id, key: sectionKey, sortOrder: keys.indexOf(sectionKey), ...data },
      update: data,
    });
    await audit({ actorId, action: "page.section_update", entity: "PageSection", entityId: `${pageKey}:${sectionKey}` }, tx);
  });
  invalidate(TAGS.pages);
}

export async function movePageSection(pageKey: PageKey, sectionKey: string, direction: "up" | "down", actorId: string) {
  const keys = Object.keys(PAGE_REGISTRY[pageKey].sections);
  await db.$transaction(async (tx) => {
    const page = await ensurePage(pageKey, tx);
    const existing = await tx.pageSection.findMany({ where: { pageId: page.id } });
    // Materialise every section so ordering is explicit.
    const order = keys
      .map((k, i) => ({ key: k, sortOrder: existing.find((e) => e.key === k)?.sortOrder ?? i }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const i = order.findIndex((o) => o.key === sectionKey);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j]!, order[i]!];
    for (let k = 0; k < order.length; k++) {
      const sectionDef = (PAGE_REGISTRY[pageKey].sections as Record<string, { defaults: Record<string, string | undefined> }>)[order[k]!.key]!;
      await tx.pageSection.upsert({
        where: { pageId_key: { pageId: page.id, key: order[k]!.key } },
        create: { pageId: page.id, key: order[k]!.key, sortOrder: k, eyebrow: sectionDef.defaults.eyebrow ?? null, heading: sectionDef.defaults.heading ?? null, body: sectionDef.defaults.body ?? null },
        update: { sortOrder: k },
      });
    }
    await audit({ actorId, action: "page.section_reorder", entity: "PageSection", entityId: `${pageKey}:${sectionKey}`, summary: direction }, tx);
  });
  invalidate(TAGS.pages);
}

export async function savePageMeta(input: z.output<typeof pageMetaSchema>, actorId: string) {
  const { pageKey, ...data } = input;
  await db.page.upsert({ where: { key: pageKey }, create: { key: pageKey, title: PAGE_REGISTRY[pageKey].title, ...data }, update: data });
  await audit({ actorId, action: "page.meta_update", entity: "Page", entityId: pageKey });
  invalidate(TAGS.pages);
}
