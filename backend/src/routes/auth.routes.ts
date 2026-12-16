import { Router } from "express";
import { z } from "zod";
import { handle, adminOf } from "../http/handler";
import { requireAuth } from "../http/middleware";
import { AppError } from "../errors";
import { env } from "../env";
import { sendEmail } from "../email";
import { logger } from "../logger";
import { clientIp, userAgent } from "../request";
import { clearSessionCookie, resolveSession, setSessionCookie } from "../auth/session";
import { authenticate, changePassword, createPasswordResetToken, resetPassword, revokeSession } from "../services/auth.service";

/** /api/auth — sign-in, sign-out, session, password reset and change. */
export const authRouter = Router();

/** Anonymous-safe probe: is there a valid session? (lets the login page skip itself without a 401). */
authRouter.get(
  "/status",
  handle(null, "none", async (_input, req) => {
    const admin = await resolveSession(req);
    return { authenticated: Boolean(admin) };
  }),
);

authRouter.post(
  "/login",
  handle(z.object({ email: z.string().max(254), password: z.string().max(256) }), "body", async (input, req, res) => {
    const user = await authenticate(input, { ip: clientIp(req), userAgent: userAgent(req) });
    if (!user) throw new AppError("UNAUTHORIZED", "Incorrect email or password — or the account is temporarily locked after repeated attempts.");
    setSessionCookie(res, user.token);
    return { user: { id: user.id, email: user.email, name: user.name, role: user.role } };
  }),
);

authRouter.post(
  "/logout",
  handle(null, "none", async (_input, req, res) => {
    const admin = await resolveSession(req);
    if (admin) await revokeSession(admin.sessionId, admin.user.id);
    clearSessionCookie(res);
    return { signedOut: true };
  }),
);

/** Current session (used by the console route guard). */
authRouter.get(
  "/session",
  requireAuth("EDITOR"),
  handle(null, "none", async (_input, req) => {
    const admin = adminOf(req);
    return { user: admin.user, sessionId: admin.sessionId };
  }),
);

authRouter.post(
  "/forgot-password",
  handle(z.object({ email: z.string().max(254) }), "body", async ({ email }, req) => {
    const e = env();
    if (!e.RESEND_API_KEY || !e.EMAIL_FROM) {
      throw new AppError(
        "UNAVAILABLE",
        "Email delivery is not configured on this server, so reset links cannot be sent. An administrator can set a new password with `npm run admin:create`.",
      );
    }
    const token = await createPasswordResetToken(email, clientIp(req));
    if (token) {
      const link = `${e.SITE_URL}/admin/reset-password?token=${encodeURIComponent(token.token)}&email=${encodeURIComponent(token.email)}`;
      const result = await sendEmail({
        to: token.email,
        subject: "Reset your console password",
        text: `Hello ${token.name},\n\nA password reset was requested for your console account. This link is valid for 30 minutes and can be used once:\n\n${link}\n\nIf you did not request this, you can ignore this email — your password will not change.`,
      });
      if (result.status !== "sent") logger.warn("auth.reset_email_not_sent", { status: result.status });
    }
    // Identical response whether or not the account exists (prevents account enumeration).
    return { message: "If an account exists for that address, a reset link is on its way. It expires in 30 minutes." };
  }),
);

authRouter.post(
  "/reset-password",
  handle(z.object({ email: z.string().max(254), token: z.string().max(200), password: z.string().max(256) }), "body", async (input) => {
    await resetPassword(input);
    return null;
  }),
);

authRouter.post(
  "/change-password",
  requireAuth("EDITOR"),
  handle(z.object({ currentPassword: z.string().min(1).max(256), newPassword: z.string().max(256) }), "body", async ({ currentPassword, newPassword }, req) => {
    const admin = adminOf(req);
    await changePassword(admin.user.id, currentPassword, newPassword, admin.sessionId);
    return null;
  }),
);
