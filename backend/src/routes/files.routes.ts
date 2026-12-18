import { Router, type Request, type Response } from "express";
import express from "express";
import sharp from "sharp";
import { collectSchema } from "@shared/analytics";
import { db } from "../db";
import { env } from "../env";
import { logger } from "../logger";
import { clientIp } from "../request";
import { localDriver } from "../storage";
import { ingestEvent } from "../services/analytics.service";
import { getPublishedSlugs } from "../services/public.service";
import { robotsTxt, sitemapXml } from "../seo";

/** Non-JSON endpoints: media delivery, image optimisation, analytics beacon, robots, sitemap, health. */
export const filesRouter = Router();

/**
 * Delivery for the development `local` storage driver. In production (STORAGE_DRIVER=s3)
 * media is served directly from the bucket/CDN and this route returns 404.
 * Only files registered in the database and not deleted are served.
 */
filesRouter.get("/media/*key", async (req: Request, res: Response) => {
  const driver = localDriver();
  if (!driver) return void res.sendStatus(404);
  const key = ([] as string[]).concat(req.params.key as unknown as string[]).join("/");
  const asset = await db.mediaAsset.findUnique({ where: { key }, select: { mimeType: true, deletedAt: true, filename: true } });
  if (!asset || asset.deletedAt) return void res.sendStatus(404);
  try {
    const file = await driver.read(key);
    res.set({
      "Content-Type": asset.mimeType,
      "Content-Length": String(file.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `inline; filename="${asset.filename.replace(/[^\w.\- ]/g, "_")}"`,
      "Cross-Origin-Resource-Policy": "cross-origin",
    });
    res.end(file.body);
  } catch {
    res.sendStatus(404);
  }
});

// ── Image optimisation (resized WebP/AVIF for <Image>) ─────────────────────────
const WIDTHS = [64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 2560];
const cache = new Map<string, Buffer>();
let cacheBytes = 0;
const CACHE_LIMIT = 64 * 1024 * 1024;

async function loadSource(src: string): Promise<Buffer | null> {
  const e = env();
  const localPrefix = `${e.API_PUBLIC_URL}/media/`;
  const local = src.startsWith("/media/") ? src.slice(7) : e.API_PUBLIC_URL && src.startsWith(localPrefix) ? src.slice(localPrefix.length) : null;
  if (local !== null) {
    const driver = localDriver();
    const asset = await db.mediaAsset.findUnique({ where: { key: local }, select: { deletedAt: true, kind: true } });
    if (!driver || !asset || asset.deletedAt || asset.kind !== "IMAGE") return null;
    return (await driver.read(local)).body;
  }
  // Remote sources: only the configured public bucket / CDN.
  if (e.S3_PUBLIC_URL && src.startsWith(`${e.S3_PUBLIC_URL.replace(/\/$/, "")}/`)) {
    const r = await fetch(src);
    if (!r.ok) return null;
    return Buffer.from(await r.arrayBuffer());
  }
  if (e.SUPABASE_URL && e.SUPABASE_STORAGE_BUCKET && src.startsWith(`${e.SUPABASE_URL}/storage/v1/object/public/${e.SUPABASE_STORAGE_BUCKET}/`)) {
    const r = await fetch(src);
    if (!r.ok) return null;
    return Buffer.from(await r.arrayBuffer());
  }
  return null;
}

filesRouter.get("/api/image", async (req: Request, res: Response) => {
  const src = typeof req.query.url === "string" ? req.query.url : "";
  const w = Number(req.query.w);
  const q = Math.min(100, Math.max(30, Number(req.query.q) || 75));
  if (!src || src.length > 600 || !WIDTHS.includes(w)) return void res.status(400).json({ ok: false, error: { code: "VALIDATION", message: "Invalid image request." } });
  const key = `${src}|${w}|${q}`;
  try {
    let out = cache.get(key);
    if (!out) {
      const input = await loadSource(src);
      if (!input) return void res.sendStatus(404);
      out = await sharp(input, { limitInputPixels: 80_000_000 }).resize({ width: w, withoutEnlargement: true }).webp({ quality: q }).toBuffer();
      cache.set(key, out);
      cacheBytes += out.byteLength;
      while (cacheBytes > CACHE_LIMIT && cache.size) {
        const first = cache.keys().next().value as string;
        cacheBytes -= cache.get(first)!.byteLength;
        cache.delete(first);
      }
    }
    res.set({ "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "cross-origin", Vary: "Accept" });
    res.end(out);
  } catch (err) {
    logger.warn("image.optimise_failed", { err });
    res.sendStatus(404);
  }
});

/** Analytics ingestion. Allowed origins only, small bodies, bot-filtered, rate-limited, de-duplicated. */
filesRouter.post("/api/collect", express.text({ type: "*/*", limit: "2kb" }), async (req: Request, res: Response) => {
  const origin = req.get("origin");
  if (origin && !env().CORS_ORIGINS.includes(origin) && origin !== `${req.protocol}://${req.get("host")}`) return void res.sendStatus(403);
  let json: unknown;
  try {
    json = JSON.parse(typeof req.body === "string" ? req.body : "");
  } catch {
    return void res.sendStatus(400);
  }
  const parsed = collectSchema.safeParse(json);
  if (!parsed.success) return void res.sendStatus(400);
  try {
    const result = await ingestEvent(parsed.data, { ip: clientIp(req), userAgent: req.get("user-agent") ?? null, siteHost: new URL(env().SITE_URL).hostname });
    res.sendStatus(result === "rate_limited" ? 429 : 204);
  } catch (err) {
    logger.error("collect.failed", { err });
    res.sendStatus(500);
  }
});

filesRouter.get("/robots.txt", async (_req, res, next) => {
  try {
    res.type("text/plain").send(await robotsTxt());
  } catch (err) {
    next(err);
  }
});

filesRouter.get("/sitemap.xml", async (_req, res, next) => {
  try {
    res.type("application/xml").send(await sitemapXml(await getPublishedSlugs()));
  } catch (err) {
    next(err);
  }
});

/** Liveness + database connectivity, for uptime monitors. Reveals no configuration. */
filesRouter.get("/api/health", async (_req, res) => {
  const started = Date.now();
  res.set("Cache-Control", "no-store");
  try {
    await db.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "ok", latencyMs: Date.now() - started });
  } catch (err) {
    logger.error("health.database_unreachable", { err });
    res.status(503).json({ status: "degraded", database: "unreachable" });
  }
});
