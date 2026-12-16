import { Router } from "express";
import { z } from "zod";
import { adminOf, handle, param } from "../../http/handler";
import { db } from "../../db";
import { AppError } from "../../errors";
import { integrationStatus } from "../../env";
import { analyticsReport, rangeFromPreset } from "../../services/analytics.service";
import { revokeSession } from "../../services/auth.service";
import type { SearchHit } from "@shared/result";

/** Console shell, overview, search, notifications, analytics, security. */
export const consoleRouter = Router();

/** Counts for the console chrome (sidebar badge + notification dot). */
consoleRouter.get(
  "/shell",
  handle(null, "none", async (_i, req) => {
    const admin = adminOf(req);
    const [inbox, notifications] = await Promise.all([
      db.contactMessage.count({ where: { status: "NEW", deletedAt: null } }),
      db.notification.count({ where: { readAt: null, OR: [{ userId: admin.user.id }, { userId: null }] } }),
    ]);
    return { user: admin.user, sessionId: admin.sessionId, counts: { inbox, notifications } };
  }),
);

consoleRouter.get(
  "/overview",
  handle(null, "none", async () => {
    const range = rangeFromPreset("30d");
    const [profile, published, drafts, messages, unread, skills, experience, recentMessages, recentActivity, report] = await Promise.all([
      db.profile.findUnique({ where: { id: "profile" }, select: { fullName: true } }),
      db.project.count({ where: { status: "PUBLISHED", deletedAt: null } }),
      db.project.count({ where: { status: "DRAFT", deletedAt: null } }),
      db.contactMessage.count({ where: { deletedAt: null } }),
      db.contactMessage.count({ where: { status: "NEW", deletedAt: null } }),
      db.skill.count(),
      db.experience.count({ where: { deletedAt: null } }),
      db.contactMessage.findMany({ where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, name: true, subject: true, status: true, createdAt: true } }),
      db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { actor: { select: { name: true } } } }),
      analyticsReport(range),
    ]);
    return { profile, published, drafts, messages, unread, skills, experience, recentMessages, recentActivity, report, integrations: integrationStatus() };
  }),
);


/** Global console search (server-side, bounded result counts). */
consoleRouter.get(
  "/search",
  handle(z.object({ q: z.string().trim().min(2).max(100) }), "query", async ({ q }) => {
    const ci = { contains: q, mode: "insensitive" as const };
    const [projects, messages, media, experience, skills] = await Promise.all([
      db.project.findMany({ where: { deletedAt: null, OR: [{ title: ci }, { summary: ci }, { slug: ci }] }, select: { id: true, title: true, status: true }, take: 6 }),
      db.contactMessage.findMany({ where: { deletedAt: null, OR: [{ name: ci }, { email: ci }, { subject: ci }] }, select: { id: true, name: true, subject: true }, take: 5, orderBy: { createdAt: "desc" } }),
      db.mediaAsset.findMany({ where: { deletedAt: null, OR: [{ filename: ci }, { title: ci }, { alt: ci }] }, select: { id: true, filename: true, kind: true }, take: 5 }),
      db.experience.findMany({ where: { deletedAt: null, OR: [{ organization: ci }, { position: ci }] }, select: { id: true, position: true, organization: true }, take: 4 }),
      db.skill.findMany({ where: { name: ci }, select: { id: true, name: true }, take: 4 }),
    ]);
    const hits: SearchHit[] = [
      ...projects.map((p) => ({ group: "Projects", title: p.title, subtitle: p.status === "PUBLISHED" ? "Published" : "Draft", href: `/admin/projects/${p.id}` })),
      ...messages.map((m) => ({ group: "Messages", title: m.subject, subtitle: m.name, href: `/admin/inbox?open=${m.id}` })),
      ...media.map((m) => ({ group: "Media", title: m.filename, subtitle: m.kind === "IMAGE" ? "Image" : "Document", href: `/admin/media?q=${encodeURIComponent(m.filename)}` })),
      ...experience.map((e) => ({ group: "Experience", title: e.position, subtitle: e.organization, href: `/admin/experience?q=${encodeURIComponent(e.position)}` })),
      ...skills.map((s) => ({ group: "Skills", title: s.name, href: `/admin/skills?q=${encodeURIComponent(s.name)}` })),
    ];
    return hits;
  }),
);

consoleRouter.get(
  "/notifications",
  handle(null, "none", async (_i, req) => {
    const admin = adminOf(req);
    const rows = await db.notification.findMany({ where: { OR: [{ userId: admin.user.id }, { userId: null }] }, orderBy: { createdAt: "desc" }, take: 15 });
    return rows.map((n) => ({ id: n.id, title: n.title, body: n.body, href: n.href, read: Boolean(n.readAt), createdAt: n.createdAt.toISOString() }));
  }),
);

consoleRouter.post(
  "/notifications/read",
  handle(z.object({ ids: z.array(z.string()).max(100).optional() }), "body", async ({ ids }, req) => {
    const admin = adminOf(req);
    await db.notification.updateMany({ where: { OR: [{ userId: admin.user.id }, { userId: null }], readAt: null, ...(ids ? { id: { in: ids } } : {}) }, data: { readAt: new Date() } });
    return null;
  }),
);

consoleRouter.get(
  "/analytics",
  handle(z.object({ range: z.string().optional() }), "query", async ({ range: preset }) => {
    const range = rangeFromPreset(preset);
    return { preset: range.preset, report: await analyticsReport(range) };
  }),
);

consoleRouter.get(
  "/security",
  handle(z.object({ q: z.string().max(100).optional(), page: z.coerce.number().int().min(1).max(10_000).optional() }), "query", async ({ q, page: p }, req) => {
    const admin = adminOf(req);
    const page = p ?? 1;
    const pageSize = 30;
    const isAdmin = admin.user.role === "ADMIN";
    const sessionWhere = { revokedAt: null, expiresAt: { gt: new Date() }, ...(isAdmin ? {} : { userId: admin.user.id }) };
    const logWhere = {
      ...(isAdmin ? {} : { actorId: admin.user.id }),
      ...(q ? { OR: [{ action: { contains: q, mode: "insensitive" as const } }, { entity: { contains: q, mode: "insensitive" as const } }, { summary: { contains: q, mode: "insensitive" as const } }] } : {}),
    };
    const [sessions, logs, total] = await Promise.all([
      db.session.findMany({ where: sessionWhere, orderBy: { lastSeenAt: "desc" }, include: { user: { select: { name: true, email: true } } }, take: 50 }),
      db.auditLog.findMany({ where: logWhere, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { actor: { select: { name: true } } } }),
      db.auditLog.count({ where: logWhere }),
    ]);
    return {
      isAdmin,
      currentSessionId: admin.sessionId,
      sessions: sessions.map(({ ipHash: _ip, ...s }) => s),
      logs: logs.map(({ ipHash: _ip, ...l }) => l),
      total,
      page,
      pageSize,
    };
  }),
);

/** Editors may revoke their own sessions; administrators may revoke any session. */
consoleRouter.post(
  "/sessions/:id/revoke",
  handle(null, "none", async (_i, req) => {
    const admin = adminOf(req);
    const id = param(req, "id");
    const s = await db.session.findUnique({ where: { id }, select: { userId: true } });
    if (!s) throw new AppError("NOT_FOUND", "Session not found.");
    if (s.userId !== admin.user.id && admin.user.role !== "ADMIN") throw new AppError("FORBIDDEN", "You can only revoke your own sessions.");
    await revokeSession(id, admin.user.id);
    return { self: id === admin.sessionId };
  }),
);
