import express from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import "./http/context";
import { env } from "./env";
import { errorHandler, notFoundHandler, requestId, requireAuth, requireTrustedOrigin } from "./http/middleware";
import { authRouter } from "./routes/auth.routes";
import { publicRouter } from "./routes/public.routes";
import { filesRouter } from "./routes/files.routes";
import { consoleRouter } from "./routes/admin/console.routes";
import { resourcesRouter, navigationRouter } from "./routes/admin/resources.routes";
import { projectsRouter } from "./routes/admin/projects.routes";
import { siteRouter } from "./routes/admin/site.routes";
import { mediaRouter } from "./routes/admin/media.routes";
import { inboxRouter } from "./routes/admin/inbox.routes";

/**
 * THE SIGNAL ATELIER API.
 *
 *   /api/auth/*     sign-in / session / password flows
 *   /api/public/*   read models for the public portfolio + contact form
 *   /api/admin/*    console (session cookie + role checks on every request)
 *   /api/collect    analytics beacon · /api/image  image optimiser · /api/health
 *   /media/*        local-driver media · /robots.txt · /sitemap.xml
 */
export function createApp() {
  const e = env();
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", e.TRUST_PROXY);
  app.set("etag", false);

  app.use(compression());
  app.use(requestId);
  app.use(
    helmet({
      // JSON API: nothing here renders HTML, so lock everything down.
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: "same-site" },
      strictTransportSecurity: { maxAge: 63_072_000, includeSubDomains: true, preload: true },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    }),
  );
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || e.CORS_ORIGINS.includes(origin) ? origin || false : false),
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type"],
      maxAge: 600,
    }),
  );
  app.use(cookieParser());

  // Media, image optimiser, analytics beacon, robots, sitemap, health.
  app.use(filesRouter);

  app.use(express.json({ limit: "1mb" }));
  // Default: no caching for all API routes.
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store, no-cache, private");
    next();
  });
  // Public GET endpoints: allow browser and CDN to cache for 60s, serve stale for 5min.
  app.use("/api/public", (req, res, next) => {
    if (req.method === "GET") res.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    next();
  });

  app.use("/api/auth", requireTrustedOrigin(), authRouter);
  app.use("/api/public", requireTrustedOrigin(), publicRouter);

  const admin = express.Router();
  admin.use(requireTrustedOrigin(), requireAuth("EDITOR"));
  admin.use("/", consoleRouter);
  admin.use("/resources", resourcesRouter);
  admin.use("/navigation", navigationRouter);
  admin.use("/projects", projectsRouter);
  admin.use("/", siteRouter);
  admin.use("/media", mediaRouter);
  admin.use("/inbox", inboxRouter);
  app.use("/api/admin", admin);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
