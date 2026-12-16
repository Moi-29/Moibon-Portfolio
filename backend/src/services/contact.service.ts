import type { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { AppError } from "../errors";
import { sendEmail } from "../email";
import { enforceRateLimit, RATE_LIMITS } from "../rate-limit";
import { hashIdentifier } from "../request";
import { logger } from "../logger";
import type { contactSchema } from "@shared/validation/contact";
import type { ContactStatus } from "~/generated/prisma/client";

const MIN_FILL_MS = 3000;

type Meta = { ip: string; userAgent: string | null; now?: number };

/**
 * Stores a contact submission, then attempts notification email. The visitor's
 * response reflects what actually happened: the message is stored (or not); the
 * email outcome is recorded for the console and never misreported.
 */
export async function submitContact(input: z.infer<typeof contactSchema>, meta: Meta) {
  const settings = await db.siteSettings.findUnique({ where: { id: "site" }, select: { contactEnabled: true } });
  if (settings && !settings.contactEnabled) throw new AppError("UNAVAILABLE", "The contact form is currently closed.");

  const now = meta.now ?? Date.now();
  if (input.website) throw new AppError("VALIDATION", "Your message could not be verified. Please try again.");
  if (now - input.startedAt < MIN_FILL_MS || input.startedAt > now + 60_000) {
    throw new AppError("VALIDATION", "That was quick — please take a moment and submit again.");
  }

  const ipHash = hashIdentifier(meta.ip, "ip");
  await enforceRateLimit(RATE_LIMITS.contact, ipHash, "You have sent several messages recently. Please try again in a few minutes.");

  const message = await db.$transaction(async (tx) => {
    const m = await tx.contactMessage.create({
      data: { name: input.name, email: input.email, subject: input.subject, message: input.message, ipHash, userAgent: meta.userAgent?.slice(0, 300) ?? null },
    });
    await tx.contactActivity.create({ data: { messageId: m.id, type: "received" } });
    await tx.notification.create({ data: { type: "contact.new", title: `New message from ${input.name}`, body: input.subject, href: `/admin/inbox?open=${m.id}` } });
    await tx.analyticsEvent.create({ data: { type: "CONTACT_SUBMIT", path: "/contact", visitorHash: ipHash } });
    return m;
  });

  const to = env().CONTACT_NOTIFY_TO;
  const result = to
    ? await sendEmail({
        to,
        replyTo: input.email,
        subject: `[Portfolio] ${input.subject}`,
        text: `New message via your portfolio\n\nFrom: ${input.name} <${input.email}>\nSubject: ${input.subject}\n\n${input.message}\n\n— Manage it in the console: ${env().SITE_URL}/admin/inbox?open=${message.id}`,
      })
    : ({ status: "not_configured" } as const);

  const delivery = result.status === "sent" ? "SENT" : result.status === "failed" ? "FAILED" : "NOT_CONFIGURED";
  try {
    await db.$transaction([
      db.contactMessage.update({ where: { id: message.id }, data: { emailDelivery: delivery, emailError: result.status === "failed" ? result.error.slice(0, 300) : null } }),
      db.contactActivity.create({ data: { messageId: message.id, type: `email.${result.status}`, detail: result.status === "failed" ? result.error.slice(0, 300) : null } }),
      ...(result.status === "failed"
        ? [db.notification.create({ data: { type: "email.failed", title: "Notification email failed", body: `Message from ${input.name} is stored but the email could not be sent.`, href: `/admin/inbox?open=${message.id}` } })]
        : []),
    ]);
  } catch (err) {
    logger.error("contact.delivery_record_failed", { messageId: message.id, err });
  }

  return { id: message.id };
}

// ── Console inbox ──────────────────────────────────────────────────────────

export type InboxFilter = "all" | "new" | "read" | "archived" | "trash";

export async function listMessages(opts: { filter: InboxFilter; q?: string; page: number; pageSize?: number }) {
  const pageSize = Math.min(50, opts.pageSize ?? 20);
  const where = {
    ...(opts.filter === "trash" ? { deletedAt: { not: null } } : { deletedAt: null }),
    ...(opts.filter === "new" ? { status: "NEW" as ContactStatus } : opts.filter === "read" ? { status: "READ" as ContactStatus } : opts.filter === "archived" ? { status: "ARCHIVED" as ContactStatus } : opts.filter === "all" ? { status: { not: "ARCHIVED" as ContactStatus } } : {}),
    ...(opts.q
      ? { OR: [{ name: { contains: opts.q, mode: "insensitive" as const } }, { email: { contains: opts.q, mode: "insensitive" as const } }, { subject: { contains: opts.q, mode: "insensitive" as const } }, { message: { contains: opts.q, mode: "insensitive" as const } }] }
      : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.contactMessage.findMany({ where, orderBy: { createdAt: "desc" }, skip: (opts.page - 1) * pageSize, take: pageSize }),
    db.contactMessage.count({ where }),
    db.contactMessage.groupBy({ by: ["status"], where: { deletedAt: null }, _count: true }),
  ]);
  return { rows, total, page: opts.page, pageSize, counts: Object.fromEntries(counts.map((c) => [c.status, c._count])) as Partial<Record<ContactStatus, number>> };
}

export async function getMessage(id: string) {
  return db.contactMessage.findUnique({ where: { id }, include: { activity: { orderBy: { createdAt: "asc" } } } });
}

export async function setMessageStatus(id: string, status: ContactStatus, actorId: string) {
  return db.$transaction(async (tx) => {
    const m = await tx.contactMessage.update({ where: { id }, data: { status } });
    await tx.contactActivity.create({ data: { messageId: id, type: `status.${status.toLowerCase()}`, actorId } });
    return m;
  });
}
