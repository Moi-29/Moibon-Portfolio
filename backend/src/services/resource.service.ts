import { db } from "../db";
import type { Prisma } from "~/generated/prisma/client";
import { audit } from "../audit";
import { AppError, validationError } from "../errors";
import { invalidate, TAGS } from "../cache";
import { RESOURCES, resourceSchemas, type ResourceKey } from "@shared/resources";
import { slugify } from "@shared/utils";

/**
 * Generic, typed CRUD for simple content entities. Each operation:
 * validates (shared Zod schema) → runs in a transaction where needed → audits → invalidates caches.
 * Authorization is enforced by the calling server action (requireRole).
 */

type Row = Record<string, unknown> & { id: string; sortOrder: number };
type Delegate = {
  findMany(args: object): Promise<Row[]>;
  findUnique(args: object): Promise<Row | null>;
  findFirst(args: object): Promise<Row | null>;
  count(args: object): Promise<number>;
  create(args: object): Promise<Row>;
  update(args: object): Promise<Row>;
  delete(args: object): Promise<Row>;
  aggregate(args: object): Promise<{ _max: { sortOrder: number | null } }>;
};

const MODEL: Record<ResourceKey, { model: string; entity: string; tags: string[]; include?: object; slugFrom?: string; inUse?: (id: string) => Promise<number> }> = {
  experience: { model: "experience", entity: "Experience", tags: [TAGS.experience] },
  education: { model: "education", entity: "Education", tags: [TAGS.education] },
  certification: { model: "certification", entity: "Certification", tags: [TAGS.archive], include: { media: { select: { id: true, filename: true, key: true, mimeType: true } } } },
  achievement: { model: "achievement", entity: "Achievement", tags: [TAGS.archive], include: { media: { select: { id: true, filename: true, key: true, mimeType: true } } } },
  service: { model: "service", entity: "Service", tags: [TAGS.archive] },
  testimonial: { model: "testimonial", entity: "Testimonial", tags: [TAGS.archive], include: { avatar: { select: { id: true, filename: true, key: true, mimeType: true } } } },
  socialLink: { model: "socialLink", entity: "SocialLink", tags: [TAGS.social] },
  skillCategory: { model: "skillCategory", entity: "SkillCategory", tags: [TAGS.skills], slugFrom: "name", include: { _count: { select: { skills: true } } } },
  skill: {
    model: "skill",
    entity: "Skill",
    tags: [TAGS.skills, TAGS.projects],
    slugFrom: "name",
    include: { category: { select: { id: true, name: true } }, _count: { select: { projects: true } } },
  },
  projectCategory: { model: "projectCategory", entity: "ProjectCategory", tags: [TAGS.projects], slugFrom: "name", include: { _count: { select: { projects: true } } } },
  navigationItem: { model: "navigationItem", entity: "NavigationItem", tags: [TAGS.navigation] },
};

type Client = typeof db | Prisma.TransactionClient;
/** Delegate for a resource on the given client (the transaction client inside $transaction). */
function d(key: ResourceKey, client: Client = db): Delegate {
  return (client as unknown as Record<string, Delegate>)[MODEL[key].model]!;
}

export type ListOptions = { q?: string; view?: "active" | "trash"; page?: number; pageSize?: number };

export async function listResource(key: ResourceKey, opts: ListOptions = {}) {
  const def = RESOURCES[key];
  const m = MODEL[key];
  const pageSize = Math.min(100, opts.pageSize ?? 50);
  const page = Math.max(1, opts.page ?? 1);
  const where: Record<string, unknown> = {};
  if (def.softDelete) where.deletedAt = opts.view === "trash" ? { not: null } : null;
  if (opts.q) where.OR = def.searchFields.map((f) => ({ [f]: { contains: opts.q, mode: "insensitive" } }));
  const [rows, total] = await Promise.all([
    d(key).findMany({ where, include: m.include, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], skip: (page - 1) * pageSize, take: pageSize }),
    d(key).count({ where }),
  ]);
  return { rows, total, page, pageSize };
}

async function uniqueSlug(key: ResourceKey, base: string, excludeId?: string) {
  const root = slugify(base) || "item";
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const existing = await d(key).findFirst({ where: { slug: candidate, ...(excludeId ? { NOT: { id: excludeId } } : {}) }, select: { id: true } });
    if (!existing) return candidate;
  }
  throw new AppError("CONFLICT", "Could not generate a unique slug. Enter one manually.");
}

async function prepare(key: ResourceKey, input: unknown, excludeId?: string) {
  const parsed = resourceSchemas[key].safeParse(input);
  if (!parsed.success) throw validationError(parsed.error);
  const data = { ...(parsed.data as Record<string, unknown>) };
  const m = MODEL[key];
  if (m.slugFrom) data.slug = await uniqueSlug(key, (data.slug as string | undefined) || String(data[m.slugFrom]), excludeId);
  if ("isCurrent" in data && data.isCurrent) data.endDate = null;
  return data;
}

export async function createResource(key: ResourceKey, input: unknown, actorId: string) {
  const data = await prepare(key, input);
  const m = MODEL[key];
  const row = await db.$transaction(async (tx) => {
    const max = await d(key, tx).aggregate({ _max: { sortOrder: true } });
    return d(key, tx).create({ data: { ...data, sortOrder: (max._max.sortOrder ?? -1) + 1 } });
  });
  await audit({ actorId, action: `${key}.create`, entity: m.entity, entityId: row.id, summary: String(row[RESOURCES[key].titleField] ?? "") });
  invalidate(...m.tags);
  return row;
}

export async function updateResource(key: ResourceKey, id: string, input: unknown, actorId: string) {
  const data = await prepare(key, input, id);
  const m = MODEL[key];
  const row = await d(key).update({ where: { id }, data });
  await audit({ actorId, action: `${key}.update`, entity: m.entity, entityId: id, summary: String(row[RESOURCES[key].titleField] ?? "") });
  invalidate(...m.tags);
  return row;
}

export async function setResourceVisibility(key: ResourceKey, id: string, visible: boolean, actorId: string) {
  const def = RESOURCES[key];
  const m = MODEL[key];
  if (!def.visibility) throw new AppError("VALIDATION", "This record has no visibility setting.");
  const data = def.visibility === "status" ? { status: visible ? "PUBLISHED" : "DRAFT" } : { visible };
  await d(key).update({ where: { id }, data });
  await audit({ actorId, action: `${key}.${visible ? "show" : "hide"}`, entity: m.entity, entityId: id });
  invalidate(...m.tags);
}

/** Move a record one position up/down by swapping sortOrder with its neighbour (in a transaction). */
export async function moveResource(key: ResourceKey, id: string, direction: "up" | "down", actorId: string) {
  const def = RESOURCES[key];
  const m = MODEL[key];
  const baseWhere = def.softDelete ? { deletedAt: null } : {};
  await db.$transaction(async (tx) => {
    const all = await d(key, tx).findMany({ where: baseWhere, select: { id: true, sortOrder: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
    const i = all.findIndex((r) => r.id === id);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= all.length) return;
    [all[i], all[j]] = [all[j]!, all[i]!];
    // Normalise to a dense 0..n sequence so ordering stays stable.
    for (let k = 0; k < all.length; k++) if (all[k]!.sortOrder !== k) await d(key, tx).update({ where: { id: all[k]!.id }, data: { sortOrder: k } });
  });
  await audit({ actorId, action: `${key}.reorder`, entity: m.entity, entityId: id, summary: direction });
  invalidate(...m.tags);
}

export async function deleteResource(key: ResourceKey, id: string, actorId: string, opts: { permanent: boolean }) {
  const def = RESOURCES[key];
  const m = MODEL[key];
  if (def.softDelete && !opts.permanent) {
    await d(key).update({ where: { id }, data: { deletedAt: new Date() } });
    await audit({ actorId, action: `${key}.trash`, entity: m.entity, entityId: id });
  } else {
    if (def.softDelete) {
      const row = await d(key).findUnique({ where: { id }, select: { deletedAt: true } });
      if (!row?.deletedAt) throw new AppError("VALIDATION", "Move the record to the trash before deleting it permanently.");
    }
    await d(key).delete({ where: { id } });
    await audit({ actorId, action: `${key}.delete`, entity: m.entity, entityId: id });
  }
  invalidate(...m.tags);
}

export async function restoreResource(key: ResourceKey, id: string, actorId: string) {
  const m = MODEL[key];
  if (!RESOURCES[key].softDelete) throw new AppError("VALIDATION", "This record type cannot be restored.");
  await d(key).update({ where: { id }, data: { deletedAt: null } });
  await audit({ actorId, action: `${key}.restore`, entity: m.entity, entityId: id });
  invalidate(...m.tags);
}

export async function relationOptions(relation: "skillCategory") {
  if (relation === "skillCategory") {
    const rows = await db.skillCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } });
    return rows.map((r) => ({ value: r.id, label: r.name }));
  }
  return [];
}

/** Writes the standard navigation set (used when the site still relies on the structural fallback). */
export async function createStandardNavigation(actorId: string, items: readonly { label: string; href: string; channel: string }[]) {
  const existing = await db.navigationItem.count();
  if (existing > 0) throw new AppError("CONFLICT", "Navigation items already exist.");
  await db.navigationItem.createMany({ data: items.map((n, i) => ({ label: n.label, href: n.href, channel: n.channel, sortOrder: i })) });
  await audit({ actorId, action: "navigationItem.create_standard", entity: "NavigationItem" });
  invalidate(TAGS.navigation);
}
