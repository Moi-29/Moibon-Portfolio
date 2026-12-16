import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "../db";
import { audit } from "../audit";
import { AppError } from "../errors";
import { hashIdentifier } from "../request";
import { consumeRateLimit, RATE_LIMITS } from "../rate-limit";
import { hashPassword, PASSWORD_MIN_LENGTH, timingSafeDummyVerify, verifyPassword } from "../auth/password";
import { newSessionToken, sessionIdFromToken, SESSION_MAX_AGE_SECONDS } from "../auth/session";

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const RESET_TOKEN_MINUTES = 30;

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(256),
});

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(256)
  .refine((p) => /[a-zA-Z]/.test(p) && /[0-9\W_]/.test(p), "Mix letters with numbers or symbols.");

type Meta = { ip: string; userAgent: string | null };

/** `token` goes into the session cookie; only its hash (`sid`) is stored. */
export type AuthenticatedUser = { id: string; email: string; name: string; role: "ADMIN" | "EDITOR"; sid: string; token: string };

/**
 * Verifies credentials, enforces rate limits and account lockout, and creates a
 * server-side session record. Returns null for any failure (no user enumeration).
 */
export async function authenticate(input: unknown, meta: Meta): Promise<AuthenticatedUser | null> {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) return null;
  const { email, password } = parsed.data;
  const ipHash = hashIdentifier(meta.ip, "ip");

  const [byIp, byEmail] = await Promise.all([
    consumeRateLimit(RATE_LIMITS.login, `ip:${ipHash}`),
    consumeRateLimit(RATE_LIMITS.login, `email:${hashIdentifier(email, "email")}`),
  ]);
  if (!byIp.allowed || !byEmail.allowed) {
    await audit({ action: "auth.rate_limited", entity: "User", summary: "Login rate limit reached", ipHash });
    return null;
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    await timingSafeDummyVerify(password);
    return null;
  }
  if (!user.isActive || (user.lockedUntil && user.lockedUntil > new Date())) {
    await timingSafeDummyVerify(password);
    await audit({ actorId: user.id, action: "auth.login_blocked", entity: "User", entityId: user.id, ipHash });
    return null;
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    const failed = user.failedLogins + 1;
    await db.user.update({
      where: { id: user.id },
      data: {
        failedLogins: failed >= MAX_FAILED ? 0 : failed,
        lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
      },
    });
    await audit({
      actorId: user.id,
      action: failed >= MAX_FAILED ? "auth.locked" : "auth.login_failed",
      entity: "User",
      entityId: user.id,
      ipHash,
    });
    return null;
  }

  const token = newSessionToken();
  const session = await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
    const s = await tx.session.create({
      data: {
        id: sessionIdFromToken(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000),
        userAgent: meta.userAgent?.slice(0, 300) ?? null,
        ipHash,
      },
    });
    await audit({ actorId: user.id, action: "auth.login", entity: "Session", entityId: s.id, ipHash }, tx);
    return s;
  });

  return { id: user.id, email: user.email, name: user.name, role: user.role, sid: session.id, token };
}

export async function revokeSession(sessionId: string, actorId: string | null) {
  await db.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit({ actorId, action: "auth.session_revoked", entity: "Session", entityId: sessionId });
}

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

/** Creates a single-use reset token. Returns null when the account does not exist (caller responds identically). */
export async function createPasswordResetToken(emailInput: string, ip: string) {
  const email = z.string().trim().toLowerCase().email().safeParse(emailInput);
  if (!email.success) throw new AppError("VALIDATION", "Enter a valid email address.", { email: ["Enter a valid email address."] });
  const limit = await consumeRateLimit(RATE_LIMITS.passwordReset, hashIdentifier(ip, "ip"));
  if (!limit.allowed) throw new AppError("RATE_LIMITED", "Too many reset requests. Try again later.");

  const user = await db.user.findUnique({ where: { email: email.data } });
  if (!user || !user.isActive) return null;

  const token = randomBytes(32).toString("base64url");
  await db.$transaction([
    db.verificationToken.deleteMany({ where: { identifier: user.email, purpose: "password-reset" } }),
    db.verificationToken.create({
      data: {
        identifier: user.email,
        tokenHash: sha256(token),
        purpose: "password-reset",
        expiresAt: new Date(Date.now() + RESET_TOKEN_MINUTES * 60_000),
      },
    }),
  ]);
  await audit({ actorId: user.id, action: "auth.reset_requested", entity: "User", entityId: user.id });
  return { token, email: user.email, name: user.name };
}

export async function resetPassword(input: { email: string; token: string; password: string }) {
  const pwd = newPasswordSchema.safeParse(input.password);
  if (!pwd.success) throw new AppError("VALIDATION", pwd.error.issues[0]?.message ?? "Invalid password.", { password: pwd.error.issues.map((i) => i.message) });

  const email = input.email.trim().toLowerCase();
  const record = await db.verificationToken.findUnique({ where: { tokenHash: sha256(input.token) } });
  if (!record || record.identifier !== email || record.usedAt || record.expiresAt < new Date() || record.purpose !== "password-reset") {
    throw new AppError("VALIDATION", "This reset link is invalid or has expired. Request a new one.");
  }
  const user = await db.user.findUnique({ where: { email } });
  if (!user) throw new AppError("VALIDATION", "This reset link is invalid or has expired. Request a new one.");

  const passwordHash = await hashPassword(pwd.data);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash, failedLogins: 0, lockedUntil: null } });
    await tx.verificationToken.update({ where: { tokenHash: record.tokenHash }, data: { usedAt: new Date() } });
    // A password reset signs out every existing session.
    await tx.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit({ actorId: user.id, action: "auth.password_reset", entity: "User", entityId: user.id }, tx);
  });
}

export async function changePassword(userId: string, currentPassword: string, nextPassword: string, keepSessionId: string) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || !(await verifyPassword(user.passwordHash, currentPassword))) {
    throw new AppError("VALIDATION", "Current password is incorrect.", { currentPassword: ["Current password is incorrect."] });
  }
  const pwd = newPasswordSchema.safeParse(nextPassword);
  if (!pwd.success) throw new AppError("VALIDATION", pwd.error.issues[0]?.message ?? "Invalid password.", { newPassword: pwd.error.issues.map((i) => i.message) });
  const passwordHash = await hashPassword(pwd.data);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await tx.session.updateMany({ where: { userId, revokedAt: null, NOT: { id: keepSessionId } }, data: { revokedAt: new Date() } });
    await audit({ actorId: userId, action: "auth.password_changed", entity: "User", entityId: userId }, tx);
  });
}
