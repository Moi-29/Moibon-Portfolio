import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { z } from "zod";
import { validationError } from "../errors";
import type { CurrentAdmin } from "../auth/session";
import "./context";

/**
 * Standard pipeline for every endpoint: validate input (body / query / params) with Zod →
 * run the service → respond `{ ok: true, data }`. Errors propagate to the error middleware,
 * which responds `{ ok: false, error }` with the matching HTTP status.
 */
export function handle<S extends z.ZodTypeAny, O>(
  schema: S | null,
  source: "body" | "query" | "none",
  fn: (input: z.infer<S>, req: Request, res: Response) => Promise<O>,
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      let input: z.infer<S> = undefined as z.infer<S>;
      if (schema) {
        const raw = source === "body" ? (req.body ?? {}) : source === "query" ? req.query : {};
        const parsed = schema.safeParse(raw);
        if (!parsed.success) throw validationError(parsed.error);
        input = parsed.data;
      }
      const data = await fn(input, req, res);
      if (!res.headersSent) res.json({ ok: true, data: data ?? null });
    } catch (err) {
      next(err);
    }
  };
}

/** The authenticated administrator (only valid after `requireAuth`). */
export function adminOf(req: Request): CurrentAdmin {
  if (!req.admin) throw new Error("requireAuth middleware missing");
  return req.admin;
}

/** Route params are always strings in Express 5; this narrows and bounds them. */
export function param(req: Request, name: string): string {
  const v = req.params[name];
  if (typeof v !== "string" || !v || v.length > 80) throw new Error(`Invalid route parameter: ${name}`);
  return v;
}
