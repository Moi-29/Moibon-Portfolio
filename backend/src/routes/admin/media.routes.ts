import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { adminOf, handle, param } from "../../http/handler";
import { AppError } from "../../errors";
import { hasRole } from "../../auth/session";
import { integrationStatus } from "../../env";
import { enforceRateLimit, RATE_LIMITS } from "../../rate-limit";
import { storage } from "../../storage";
import { findOrphans, listMedia, MEDIA_LIMITS, mediaUsage, purgeMedia, replaceMedia, restoreMedia, trashMedia, updateMediaMeta, uploadMedia } from "../../services/media.service";
import { mediaMetaSchema } from "@shared/validation/media";

/** /api/admin/media */
export const mediaRouter = Router();

const listSchema = z.object({
  q: z.string().max(100).optional(),
  kind: z.string().optional(),
  view: z.string().optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  pageSize: z.coerce.number().int().min(1).max(60).optional(),
});

mediaRouter.get(
  "/",
  handle(listSchema, "query", async ({ q, kind: k, view: v, page, pageSize }, req) => {
    const kind = k === "IMAGE" || k === "DOCUMENT" ? k : undefined;
    const view = v === "trash" ? "trash" : "active";
    const data = await listMedia({ q, kind, view, page: page ?? 1, pageSize: pageSize ?? 36 });
    return { ...data, kind: kind ?? null, view, storage: integrationStatus().storage, canPurge: adminOf(req).user.role === "ADMIN" };
  }),
);

/** Multipart upload into memory (bounded), then validated by content in the media service. */
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MEDIA_LIMITS.documentBytes, files: 1, fields: 4 } });

mediaRouter.post(
  "/upload",
  async (req: Request, _res: Response, next: NextFunction) => {
    try {
      await enforceRateLimit(RATE_LIMITS.upload, adminOf(req).user.id, "Upload limit reached. Try again in a few minutes.");
      next();
    } catch (err) {
      next(err);
    }
  },
  upload.single("file"),
  handle(null, "none", async (_i, req) => {
    const admin = adminOf(req);
    const file = req.file;
    if (!file) throw new AppError("VALIDATION", "No file received.");
    const replaceId = typeof req.body?.replaceId === "string" ? req.body.replaceId : "";
    if (replaceId) {
      const asset = await replaceMedia(replaceId, { name: file.originalname, bytes: file.buffer }, admin.user.id);
      return { asset: { ...asset, url: storage().publicUrl(asset.key) }, duplicate: false };
    }
    const result = await uploadMedia({ name: file.originalname, bytes: file.buffer }, admin.user.id);
    return { asset: { ...result.asset, url: storage().publicUrl(result.asset.key) }, duplicate: result.duplicate };
  }),
);

mediaRouter.get(
  "/orphans",
  handle(null, "none", async () => {
    const rows = await findOrphans();
    return rows.map((r) => ({ id: r.id, filename: r.filename, bytes: r.bytes }));
  }),
);

/** Moves every currently-unused (older than 24h) file to the trash. Nothing is destroyed. */
mediaRouter.post(
  "/orphans/trash",
  handle(null, "none", async (_i, req) => {
    const admin = adminOf(req);
    if (!hasRole(admin, "ADMIN")) throw new AppError("FORBIDDEN", "You do not have permission to do that.");
    const rows = await findOrphans();
    for (const r of rows) await trashMedia(r.id, admin.user.id);
    return { count: rows.length };
  }),
);

mediaRouter.patch(
  "/:id",
  handle(mediaMetaSchema.omit({ id: true }), "body", async (data, req) => {
    await updateMediaMeta(param(req, "id"), data, adminOf(req).user.id);
    return null;
  }),
);

mediaRouter.get("/:id/usage", handle(null, "none", async (_i, req) => mediaUsage(param(req, "id"))));

mediaRouter.post(
  "/:id/trash",
  handle(null, "none", async (_i, req) => {
    await trashMedia(param(req, "id"), adminOf(req).user.id);
    return null;
  }),
);

mediaRouter.post(
  "/:id/restore",
  handle(null, "none", async (_i, req) => {
    await restoreMedia(param(req, "id"), adminOf(req).user.id);
    return null;
  }),
);

mediaRouter.delete(
  "/:id",
  handle(null, "none", async (_i, req) => {
    const admin = adminOf(req);
    if (!hasRole(admin, "ADMIN")) throw new AppError("FORBIDDEN", "You do not have permission to do that.");
    await purgeMedia(param(req, "id"), admin.user.id);
    return null;
  }),
);
