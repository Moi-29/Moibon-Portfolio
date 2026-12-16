import { Router } from "express";
import { z } from "zod";
import { adminOf, handle, param } from "../../http/handler";
import { AppError } from "../../errors";
import { hasRole } from "../../auth/session";
import { db } from "../../db";
import { audit } from "../../audit";
import { integrationStatus } from "../../env";
import { getMessage, listMessages, setMessageStatus, type InboxFilter } from "../../services/contact.service";

/** /api/admin/inbox */
export const inboxRouter = Router();

inboxRouter.get(
  "/",
  handle(z.object({ q: z.string().max(100).optional(), filter: z.string().optional(), page: z.coerce.number().int().min(1).max(10_000).optional(), open: z.string().max(40).optional() }), "query", async ({ q, filter: f, page, open: openId }) => {
    const filter = (["all", "new", "read", "archived", "trash"].includes(f ?? "") ? f : "all") as InboxFilter;
    const [open, data] = await Promise.all([openId ? getMessage(openId) : null, listMessages({ filter, q, page: page ?? 1 })]);
    return { ...data, filter, open, email: integrationStatus().email };
  }),
);

inboxRouter.post(
  "/:id/status",
  handle(z.object({ status: z.enum(["NEW", "READ", "ARCHIVED"]) }), "body", async ({ status }, req) => {
    await setMessageStatus(param(req, "id"), status, adminOf(req).user.id);
    return null;
  }),
);

inboxRouter.post(
  "/:id/trash",
  handle(null, "none", async (_i, req) => {
    const id = param(req, "id");
    const admin = adminOf(req);
    await db.$transaction([
      db.contactMessage.update({ where: { id }, data: { deletedAt: new Date() } }),
      db.contactActivity.create({ data: { messageId: id, type: "trashed", actorId: admin.user.id } }),
    ]);
    await audit({ actorId: admin.user.id, action: "contact.trash", entity: "ContactMessage", entityId: id });
    return null;
  }),
);

inboxRouter.post(
  "/:id/restore",
  handle(null, "none", async (_i, req) => {
    const id = param(req, "id");
    const admin = adminOf(req);
    await db.$transaction([
      db.contactMessage.update({ where: { id }, data: { deletedAt: null } }),
      db.contactActivity.create({ data: { messageId: id, type: "restored", actorId: admin.user.id } }),
    ]);
    await audit({ actorId: admin.user.id, action: "contact.restore", entity: "ContactMessage", entityId: id });
    return null;
  }),
);

inboxRouter.delete(
  "/:id",
  handle(null, "none", async (_i, req) => {
    const id = param(req, "id");
    const admin = adminOf(req);
    if (!hasRole(admin, "ADMIN")) throw new AppError("FORBIDDEN", "You do not have permission to do that.");
    const m = await db.contactMessage.findUnique({ where: { id }, select: { deletedAt: true } });
    if (!m) throw new AppError("NOT_FOUND", "Message not found.");
    if (!m.deletedAt) throw new AppError("VALIDATION", "Move the message to the trash first.");
    await db.contactMessage.delete({ where: { id } });
    await audit({ actorId: admin.user.id, action: "contact.purge", entity: "ContactMessage", entityId: id });
    return null;
  }),
);
