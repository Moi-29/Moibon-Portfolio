import { createHash, randomBytes } from "node:crypto";
import type { CookieOptions, Request, Response } from "express";
import { db } from "../db";
import { env } from "../env";
import type { Role } from "~/generated/prisma/client";

export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60; // 8 hours
export const SESSION_COOKIE = "atelier_session";

export type CurrentAdmin = {
  sessionId: string;
  user: { id: string; email: string; name: string; role: Role };
};

/** 256-bit random token for the cookie. */
export function newSessionToken() {
  return randomBytes(32).toString("base64url");
}

/** The database only ever stores the SHA-256 of the token (used as the Session row id). */
export function sessionIdFromToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionCookieOptions(): CookieOptions {
  const e = env();
  return {
    httpOnly: true,
    secure: e.NODE_ENV === "production",
    sameSite: e.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
    domain: e.COOKIE_DOMAIN,
    maxAge: SESSION_MAX_AGE_SECONDS * 1000,
  };
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
}

export function clearSessionCookie(res: Response) {
  const { maxAge: _maxAge, ...opts } = sessionCookieOptions();
  res.clearCookie(SESSION_COOKIE, opts);
}

/**
 * Resolves the signed-in administrator by re-validating the server-side session
 * record on every request (revocation, expiry, account deactivation take effect immediately).
 */
export async function resolveSession(req: Request): Promise<CurrentAdmin | null> {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== "string" || token.length < 20 || token.length > 200) return null;
  const record = await db.session.findUnique({
    where: { id: sessionIdFromToken(token) },
    include: { user: { select: { id: true, email: true, name: true, role: true, isActive: true } } },
  });
  if (!record || record.revokedAt || record.expiresAt < new Date() || !record.user.isActive) return null;
  if (Date.now() - record.lastSeenAt.getTime() > 5 * 60_000) {
    await db.session.update({ where: { id: record.id }, data: { lastSeenAt: new Date() } });
  }
  const { isActive: _ignored, ...user } = record.user;
  return { sessionId: record.id, user };
}

const rank: Record<Role, number> = { EDITOR: 1, ADMIN: 2 };
export function hasRole(admin: CurrentAdmin, minimum: Role) {
  return rank[admin.user.role] >= rank[minimum];
}
