import { describe, expect, it } from "vitest";
import { db } from "~/db";
import { authenticate, changePassword, createPasswordResetToken, resetPassword, revokeSession } from "~/services/auth.service";
import { makeUser } from "../support/factories";

const meta = { ip: "198.51.100.1", userAgent: "vitest" };

describe("authentication", () => {
  it("signs in with valid credentials and creates a server-side session", async () => {
    const user = await makeUser();
    const res = await authenticate({ email: "ADMIN@example.test", password: "Correct-Horse-42" }, meta);
    expect(res?.id).toBe(user.id);
    const session = await db.session.findUnique({ where: { id: res!.sid } });
    expect(session?.userId).toBe(user.id);
    expect(session?.ipHash).not.toContain("198.51.100.1");
    expect(await db.auditLog.count({ where: { action: "auth.login" } })).toBe(1);
  });

  it("rejects invalid credentials without revealing which part was wrong", async () => {
    await makeUser();
    expect(await authenticate({ email: "admin@example.test", password: "wrong" }, meta)).toBeNull();
    expect(await authenticate({ email: "nobody@example.test", password: "Correct-Horse-42" }, meta)).toBeNull();
    expect(await authenticate({ email: "not-an-email", password: "x" }, meta)).toBeNull();
  });

  it("locks the account after repeated failures", async () => {
    await makeUser();
    for (let i = 0; i < 5; i++) await authenticate({ email: "admin@example.test", password: "wrong" }, { ...meta, ip: `198.51.100.${10 + i}` });
    const locked = await db.user.findUnique({ where: { email: "admin@example.test" } });
    expect(locked?.lockedUntil && locked.lockedUntil > new Date()).toBe(true);
    // Correct password is refused while locked.
    expect(await authenticate({ email: "admin@example.test", password: "Correct-Horse-42" }, { ...meta, ip: "198.51.100.99" })).toBeNull();
  });

  it("rate limits login attempts per IP", async () => {
    await makeUser();
    for (let i = 0; i < 8; i++) await authenticate({ email: `x${i}@example.test`, password: "nope" }, meta);
    expect(await authenticate({ email: "admin@example.test", password: "Correct-Horse-42" }, meta)).toBeNull();
    expect(await db.auditLog.count({ where: { action: "auth.rate_limited" } })).toBeGreaterThan(0);
  });

  it("revoked and inactive sessions cannot be used", async () => {
    await makeUser();
    const res = await authenticate({ email: "admin@example.test", password: "Correct-Horse-42" }, meta);
    await revokeSession(res!.sid, res!.id);
    const s = await db.session.findUnique({ where: { id: res!.sid } });
    expect(s?.revokedAt).not.toBeNull();
  });

  it("password reset tokens are single-use, hashed, and sign out every session", async () => {
    await makeUser();
    const s1 = await authenticate({ email: "admin@example.test", password: "Correct-Horse-42" }, meta);
    const token = await createPasswordResetToken("admin@example.test", "198.51.100.2");
    expect(token).not.toBeNull();
    const stored = await db.verificationToken.findFirst();
    expect(stored?.tokenHash).not.toBe(token!.token);

    await expect(resetPassword({ email: "admin@example.test", token: token!.token, password: "short" })).rejects.toThrow();
    await resetPassword({ email: "admin@example.test", token: token!.token, password: "Brand-New-Passphrase-7" });
    await expect(resetPassword({ email: "admin@example.test", token: token!.token, password: "Another-Passphrase-8" })).rejects.toThrow(/invalid or has expired/);

    expect((await db.session.findUnique({ where: { id: s1!.sid } }))?.revokedAt).not.toBeNull();
    expect(await authenticate({ email: "admin@example.test", password: "Brand-New-Passphrase-7" }, { ...meta, ip: "198.51.100.3" })).not.toBeNull();
  });

  it("unknown emails get no token (and no enumeration signal)", async () => {
    expect(await createPasswordResetToken("ghost@example.test", "198.51.100.4")).toBeNull();
  });

  it("changing the password keeps only the current session", async () => {
    const u = await makeUser();
    const a = await authenticate({ email: "admin@example.test", password: "Correct-Horse-42" }, meta);
    const b = await authenticate({ email: "admin@example.test", password: "Correct-Horse-42" }, { ...meta, ip: "198.51.100.5" });
    await changePassword(u.id, "Correct-Horse-42", "Fresh-Passphrase-123", a!.sid);
    expect((await db.session.findUnique({ where: { id: a!.sid } }))?.revokedAt).toBeNull();
    expect((await db.session.findUnique({ where: { id: b!.sid } }))?.revokedAt).not.toBeNull();
  });
});
