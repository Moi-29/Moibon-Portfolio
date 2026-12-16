import { createHash } from "node:crypto";
import type { Request } from "express";
import { env } from "./env";

/** Client IP as resolved by Express from trusted proxy headers (`app.set("trust proxy", TRUST_PROXY)`). */
export function clientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "0.0.0.0";
}

export function userAgent(req: Request): string | null {
  return req.get("user-agent")?.slice(0, 300) ?? null;
}

/** One-way hash so raw IPs are never stored. */
export function hashIdentifier(value: string, scope = "id"): string {
  const salt = env().ANALYTICS_SALT ?? env().AUTH_SECRET;
  return createHash("sha256").update(`${scope}:${salt}:${value}`).digest("hex").slice(0, 32);
}
