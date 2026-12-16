import { Resend } from "resend";
import { env } from "./env";
import { logger } from "./logger";

export type EmailResult = { status: "sent"; id: string } | { status: "not_configured" } | { status: "failed"; error: string };

let client: Resend | null | undefined;
function resend(): Resend | null {
  if (client !== undefined) return client;
  const key = env().RESEND_API_KEY;
  client = key ? new Resend(key) : null;
  return client;
}

/**
 * Plain-text transactional email through Resend. Plain text means visitor-supplied
 * content can never inject markup. Returns an explicit status — callers record it,
 * and nothing claims delivery that did not happen.
 */
export async function sendEmail(input: { to: string; subject: string; text: string; replyTo?: string }): Promise<EmailResult> {
  const r = resend();
  const from = env().EMAIL_FROM;
  if (!r || !from) return { status: "not_configured" };
  try {
    const { data, error } = await r.emails.send({
      from,
      to: input.to,
      subject: input.subject.replace(/[\r\n]+/g, " ").slice(0, 200),
      text: input.text,
      replyTo: input.replyTo,
    });
    if (error || !data) {
      logger.warn("email.failed", { provider: "resend", name: error?.name, message: error?.message });
      return { status: "failed", error: error?.message ?? "Unknown email provider error" };
    }
    return { status: "sent", id: data.id };
  } catch (err) {
    logger.error("email.exception", { err });
    return { status: "failed", error: err instanceof Error ? err.message : "Email provider unreachable" };
  }
}
