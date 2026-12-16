import { db } from "./db";
import { AppError } from "./errors";

export type RateLimitRule = { name: string; limit: number; windowSeconds: number };

export const RATE_LIMITS = {
  login: { name: "login", limit: 8, windowSeconds: 15 * 60 },
  passwordReset: { name: "pwreset", limit: 4, windowSeconds: 60 * 60 },
  contact: { name: "contact", limit: 4, windowSeconds: 10 * 60 },
  collect: { name: "collect", limit: 120, windowSeconds: 60 },
  upload: { name: "upload", limit: 60, windowSeconds: 10 * 60 },
} satisfies Record<string, RateLimitRule>;

/**
 * Fixed-window limiter stored in Postgres (works across serverless instances,
 * no extra infrastructure). Single atomic upsert per check.
 */
export async function consumeRateLimit(rule: RateLimitRule, identifier: string) {
  const key = `${rule.name}:${identifier}`;
  const rows = await db.$queryRaw<{ count: number; windowStart: Date }[]>`
    INSERT INTO "RateLimit" ("key", "windowStart", "count")
    VALUES (${key}, now(), 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${rule.windowSeconds}) THEN 1 ELSE "RateLimit"."count" + 1 END,
      "windowStart" = CASE WHEN "RateLimit"."windowStart" < now() - make_interval(secs => ${rule.windowSeconds}) THEN now() ELSE "RateLimit"."windowStart" END
    RETURNING "count", "windowStart"`;
  const row = rows[0]!;
  const resetAt = new Date(row.windowStart.getTime() + rule.windowSeconds * 1000);
  return { allowed: row.count <= rule.limit, remaining: Math.max(0, rule.limit - row.count), resetAt };
}

export async function enforceRateLimit(rule: RateLimitRule, identifier: string, message?: string) {
  const result = await consumeRateLimit(rule, identifier);
  if (!result.allowed) {
    const minutes = Math.max(1, Math.ceil((result.resetAt.getTime() - Date.now()) / 60_000));
    throw new AppError("RATE_LIMITED", message ?? `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`);
  }
  return result;
}

/** Housekeeping: remove expired windows (called opportunistically). */
export async function pruneRateLimits() {
  await db.rateLimit.deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 24 * 3600 * 1000) } } });
}
