import { randomUUID } from "node:crypto";
import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from "express";
import { MulterError } from "multer";
import { STATUS_FOR } from "@shared/result";
import { AppError, toActionError } from "../errors";
import { env } from "../env";
import { logger } from "../logger";
import { hasRole, resolveSession } from "../auth/session";
import type { Role } from "~/generated/prisma/client";

export const requestId: RequestHandler = (req, res, next) => {
  req.requestId = randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  next();
};

/**
 * CSRF defence for cookie-authenticated requests: every state-changing request must come
 * from an allowed browser origin. Combined with `SameSite=Lax` cookies and JSON-only bodies
 * (which force a CORS preflight cross-origin), forged cross-site requests are rejected.
 */
export function requireTrustedOrigin(opts: { allowMissing?: boolean } = {}): RequestHandler {
  return (req, _res, next) => {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
    const origin = req.get("origin");
    if (!origin) return opts.allowMissing ? next() : next(new AppError("FORBIDDEN", "Missing request origin."));
    const allowed = env().CORS_ORIGINS;
    const self = `${req.protocol}://${req.get("host")}`;
    if (allowed.includes(origin) || origin === self) return next();
    next(new AppError("FORBIDDEN", "Cross-origin request rejected."));
  };
}

/** Re-validates the session row on every request and enforces the minimum role server-side. */
export function requireAuth(minimum: Role = "EDITOR"): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const admin = await resolveSession(req);
      if (!admin) throw new AppError("UNAUTHORIZED", "Your session has ended. Sign in again.");
      if (!hasRole(admin, minimum)) throw new AppError("FORBIDDEN", "You do not have permission to do that.");
      req.admin = admin;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** For routes mounted behind requireAuth: role check before any body validation. */
export function requireRole(minimum: Role): RequestHandler {
  return (req, _res, next) => {
    if (!req.admin) return next(new AppError("UNAUTHORIZED", "Your session has ended. Sign in again."));
    if (!hasRole(req.admin, minimum)) return next(new AppError("FORBIDDEN", "You do not have permission to do that."));
    next();
  };
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ ok: false, error: { code: "NOT_FOUND", message: "Not found." } });
};

/**
 * Single error boundary: known errors map to their status; anything else is logged as one
 * structured JSON line (with request id, method and path only — no bodies, cookies or
 * headers) and returned as a generic message.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let mapped = toActionError(err);
  if (err instanceof MulterError) {
    mapped = { code: "VALIDATION", message: err.code === "LIMIT_FILE_SIZE" ? "File too large." : "Upload rejected." };
  } else if (err instanceof SyntaxError && "body" in err) {
    mapped = { code: "VALIDATION", message: "Malformed JSON body." };
  } else if ((err as { type?: string }).type === "entity.too.large") {
    mapped = { code: "VALIDATION", message: "Request body too large." };
  }
  if (!(err instanceof AppError) && !(err instanceof MulterError) && mapped.code === "INTERNAL") {
    logger.error("request.unhandled_error", { requestId: req.requestId, method: req.method, path: req.path, err });
  }
  if (res.headersSent) return;
  res.status(STATUS_FOR[mapped.code]).json({ ok: false, error: mapped, requestId: req.requestId });
};
