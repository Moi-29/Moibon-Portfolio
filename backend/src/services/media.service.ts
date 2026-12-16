import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { db } from "../db";
import { audit } from "../audit";
import { AppError } from "../errors";
import { invalidate, TAGS } from "../cache";
import { logger } from "../logger";
import { storage } from "../storage";
import { parseBlocks, referencedMedia } from "@shared/content/blocks";
import type { MediaKind } from "~/generated/prisma/client";

export const MEDIA_LIMITS = { imageBytes: 10 * 1024 * 1024, documentBytes: 15 * 1024 * 1024 };
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);
const DOCUMENT_TYPES = new Set(["application/pdf"]);
const MAX_IMAGE_EDGE = 2560;

type Prepared = { kind: MediaKind; body: Buffer; mimeType: string; ext: string; width: number | null; height: number | null; checksum: string };

/**
 * Validates by content (magic bytes), never by the browser-supplied name or MIME type.
 * Images are re-encoded with sharp: EXIF orientation applied, metadata (incl. GPS) stripped,
 * downscaled to a sane maximum and stored as WebP. SVG is intentionally not accepted (script risk).
 */
export async function prepareUpload(input: Buffer): Promise<Prepared> {
  if (input.byteLength === 0) throw new AppError("VALIDATION", "The file is empty.");
  const detected = await fileTypeFromBuffer(input);
  const mime = detected?.mime ?? "";
  if (IMAGE_TYPES.has(mime)) {
    if (input.byteLength > MEDIA_LIMITS.imageBytes) throw new AppError("VALIDATION", "Images must be 10 MB or smaller.");
    try {
      const pipeline = sharp(input, { animated: false, limitInputPixels: 80_000_000 }).rotate().resize({ width: MAX_IMAGE_EDGE, height: MAX_IMAGE_EDGE, fit: "inside", withoutEnlargement: true });
      const { data, info } = await pipeline.webp({ quality: 82, effort: 4 }).toBuffer({ resolveWithObject: true });
      return { kind: "IMAGE", body: data, mimeType: "image/webp", ext: "webp", width: info.width, height: info.height, checksum: createHash("sha256").update(input).digest("hex") };
    } catch {
      throw new AppError("VALIDATION", "This image could not be processed. It may be corrupt.");
    }
  }
  if (DOCUMENT_TYPES.has(mime)) {
    if (input.byteLength > MEDIA_LIMITS.documentBytes) throw new AppError("VALIDATION", "Documents must be 15 MB or smaller.");
    return { kind: "DOCUMENT", body: input, mimeType: mime, ext: "pdf", width: null, height: null, checksum: createHash("sha256").update(input).digest("hex") };
  }
  throw new AppError("VALIDATION", "Unsupported file type. Upload JPEG, PNG, WebP, AVIF, GIF or PDF.");
}

function newKey(kind: MediaKind, ext: string) {
  const now = new Date();
  const folder = kind === "IMAGE" ? "images" : "documents";
  return `${folder}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID().replace(/-/g, "")}.${ext}`;
}

function cleanFilename(name: string) {
  const base = name.replace(/[/\\]/g, "").replace(/[^\w.\- ()]/g, "_").trim().slice(0, 140);
  return base || "upload";
}

export async function uploadMedia(file: { name: string; bytes: Buffer }, actorId: string) {
  const prepared = await prepareUpload(file.bytes);
  const existing = await db.mediaAsset.findFirst({ where: { checksum: prepared.checksum, deletedAt: null } });
  if (existing) return { asset: existing, duplicate: true };

  const key = newKey(prepared.kind, prepared.ext);
  await storage().put(key, prepared.body, prepared.mimeType);
  try {
    const asset = await db.mediaAsset.create({
      data: {
        key,
        kind: prepared.kind,
        filename: cleanFilename(file.name).replace(/\.[a-z0-9]+$/i, "") + `.${prepared.ext}`,
        mimeType: prepared.mimeType,
        bytes: prepared.body.byteLength,
        width: prepared.width,
        height: prepared.height,
        checksum: prepared.checksum,
        uploadedBy: actorId,
      },
    });
    await audit({ actorId, action: "media.upload", entity: "MediaAsset", entityId: asset.id, summary: asset.filename });
    return { asset, duplicate: false };
  } catch (err) {
    // Compensate: never leave an orphaned object without a database record.
    await storage().delete(key).catch((e) => logger.error("media.compensate_failed", { key, e }));
    throw err;
  }
}

export async function replaceMedia(id: string, file: { name: string; bytes: Buffer }, actorId: string) {
  const current = await db.mediaAsset.findUnique({ where: { id } });
  if (!current || current.deletedAt) throw new AppError("NOT_FOUND", "Media not found.");
  const prepared = await prepareUpload(file.bytes);
  if (prepared.kind !== current.kind) throw new AppError("VALIDATION", `Replace an ${current.kind === "IMAGE" ? "image with an image" : "document with a document"}.`);
  const key = newKey(prepared.kind, prepared.ext);
  await storage().put(key, prepared.body, prepared.mimeType);
  try {
    const asset = await db.mediaAsset.update({
      where: { id },
      data: { key, mimeType: prepared.mimeType, bytes: prepared.body.byteLength, width: prepared.width, height: prepared.height, checksum: prepared.checksum },
    });
    await storage().delete(current.key).catch((e) => logger.warn("media.old_object_delete_failed", { key: current.key, e }));
    await audit({ actorId, action: "media.replace", entity: "MediaAsset", entityId: id, summary: asset.filename });
    invalidateAll();
    return asset;
  } catch (err) {
    await storage().delete(key).catch(() => {});
    throw err;
  }
}

function invalidateAll() {
  invalidate(TAGS.profile, TAGS.projects, TAGS.archive, TAGS.seo);
}

export async function updateMediaMeta(id: string, data: { filename: string; title: string | null; alt: string | null }, actorId: string) {
  const asset = await db.mediaAsset.update({ where: { id }, data: { filename: cleanFilename(data.filename), title: data.title, alt: data.alt } });
  await audit({ actorId, action: "media.update", entity: "MediaAsset", entityId: id, summary: asset.filename });
  invalidateAll();
  return asset;
}

/** Every place a media asset is referenced (FKs and content blocks). */
export async function mediaUsage(id: string) {
  const [asset, blockRefs] = await Promise.all([
    db.mediaAsset.findUnique({
      where: { id },
      select: {
        _count: { select: { profilePortraits: true, profileCvs: true, seoImages: true, projectCovers: true, projectGallery: true, certifications: true, achievements: true, testimonials: true } },
      },
    }),
    blockReferences(),
  ]);
  if (!asset) return { total: 0, places: [] as string[] };
  const c = asset._count;
  const places: string[] = [];
  if (c.profilePortraits) places.push("Profile portrait");
  if (c.profileCvs) places.push("Profile CV");
  if (c.seoImages) places.push("Default social image");
  if (c.projectCovers) places.push(`${c.projectCovers} project cover(s)`);
  if (c.projectGallery) places.push(`${c.projectGallery} project gallery item(s)`);
  if (c.certifications) places.push(`${c.certifications} certification(s)`);
  if (c.achievements) places.push(`${c.achievements} achievement(s)`);
  if (c.testimonials) places.push(`${c.testimonials} testimonial(s)`);
  const inBlocks = blockRefs.get(id) ?? 0;
  if (inBlocks) places.push(`${inBlocks} content block(s)`);
  return { total: places.length, places };
}

/** Media ids referenced inside structured content (case studies, profile bio). */
async function blockReferences() {
  const fields = ["overview", "problem", "objectives", "architecture", "decisions", "implementation", "features", "challenges", "outcomes"] as const;
  const [projects, profile] = await Promise.all([
    db.project.findMany({ select: Object.fromEntries(fields.map((f) => [f, true])) as Record<(typeof fields)[number], true> }),
    db.profile.findUnique({ where: { id: "profile" }, select: { bio: true } }),
  ]);
  const counts = new Map<string, number>();
  const add = (v: unknown) => referencedMedia(parseBlocks(v)).forEach((m) => counts.set(m, (counts.get(m) ?? 0) + 1));
  for (const p of projects) for (const f of fields) add((p as Record<string, unknown>)[f]);
  add(profile?.bio);
  return counts;
}

export async function trashMedia(id: string, actorId: string | null) {
  const usage = await mediaUsage(id);
  if (usage.total > 0) throw new AppError("IN_USE", `This file is in use (${usage.places.join(", ")}). Remove it there first.`);
  await db.mediaAsset.update({ where: { id }, data: { deletedAt: new Date() } });
  await audit({ actorId, action: "media.trash", entity: "MediaAsset", entityId: id });
}

export async function restoreMedia(id: string, actorId: string) {
  await db.mediaAsset.update({ where: { id }, data: { deletedAt: null } });
  await audit({ actorId, action: "media.restore", entity: "MediaAsset", entityId: id });
}

/** Permanent deletion: only from the trash, only when unused. Removes the stored object too. */
export async function purgeMedia(id: string, actorId: string | null) {
  const asset = await db.mediaAsset.findUnique({ where: { id } });
  if (!asset) throw new AppError("NOT_FOUND", "Media not found.");
  if (!asset.deletedAt) throw new AppError("VALIDATION", "Move the file to the trash before deleting it permanently.");
  const usage = await mediaUsage(id);
  if (usage.total > 0) throw new AppError("IN_USE", `This file is still referenced (${usage.places.join(", ")}).`);
  await db.mediaAsset.delete({ where: { id } });
  await storage().delete(asset.key).catch((e) => logger.error("media.object_delete_failed", { key: asset.key, e }));
  await audit({ actorId, action: "media.purge", entity: "MediaAsset", entityId: id, summary: asset.filename });
}

/** Unused, non-trashed media older than `minAgeHours` (fresh uploads may not be attached yet). */
export async function findOrphans(minAgeHours = 24) {
  const candidates = await db.mediaAsset.findMany({
    where: {
      deletedAt: null,
      createdAt: { lt: new Date(Date.now() - minAgeHours * 3600_000) },
      profilePortraits: { none: {} },
      profileCvs: { none: {} },
      seoImages: { none: {} },
      projectCovers: { none: {} },
      projectGallery: { none: {} },
      certifications: { none: {} },
      achievements: { none: {} },
      testimonials: { none: {} },
    },
    select: { id: true, filename: true, bytes: true, createdAt: true },
    take: 500,
  });
  const refs = await blockReferences();
  return candidates.filter((c) => !refs.has(c.id));
}

export async function listMedia(opts: { q?: string; kind?: MediaKind; view?: "active" | "trash"; page?: number; pageSize?: number }) {
  const pageSize = Math.min(60, opts.pageSize ?? 30);
  const page = Math.max(1, opts.page ?? 1);
  const where = {
    deletedAt: opts.view === "trash" ? { not: null } : null,
    ...(opts.kind ? { kind: opts.kind } : {}),
    ...(opts.q ? { OR: [{ filename: { contains: opts.q, mode: "insensitive" as const } }, { title: { contains: opts.q, mode: "insensitive" as const } }, { alt: { contains: opts.q, mode: "insensitive" as const } }] } : {}),
  };
  const [rows, total] = await Promise.all([db.mediaAsset.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }), db.mediaAsset.count({ where })]);
  return { rows: rows.map((r) => ({ ...r, url: storage().publicUrl(r.key) })), total, page, pageSize };
}
export type MediaRow = Awaited<ReturnType<typeof listMedia>>["rows"][number];
