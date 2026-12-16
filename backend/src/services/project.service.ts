import { db } from "../db";
import { audit } from "../audit";
import { AppError } from "../errors";
import { invalidate, TAGS } from "../cache";
import { storage } from "../storage";
import { CASE_STUDY_FIELDS, type ProjectData } from "@shared/validation/project";
import { slugify } from "@shared/utils";
import { parseBlocks } from "@shared/content/blocks";
import type { Prisma } from "~/generated/prisma/client";

export type ProjectListFilter = "all" | "published" | "draft" | "trash";

async function uniqueProjectSlug(base: string, excludeId?: string) {
  const root = slugify(base) || "project";
  for (let i = 0; i < 100; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const hit = await db.project.findFirst({ where: { slug: candidate, ...(excludeId ? { NOT: { id: excludeId } } : {}) }, select: { id: true } });
    if (!hit) return candidate;
  }
  throw new AppError("CONFLICT", "Could not generate a unique slug.");
}

function scalarData(input: ProjectData) {
  const blocks = Object.fromEntries(CASE_STUDY_FIELDS.map((f) => [f.key, input[f.key] as unknown as Prisma.InputJsonValue]));
  return {
    title: input.title,
    summary: input.summary,
    status: input.status,
    state: input.state,
    featured: input.featured,
    year: input.year,
    role: input.role,
    client: input.client,
    liveUrl: input.liveUrl,
    repoUrl: input.repoUrl,
    categoryId: input.categoryId,
    coverId: input.coverId,
    seoTitle: input.seoTitle,
    seoDescription: input.seoDescription,
    canonicalUrl: input.canonicalUrl,
    noIndex: input.noIndex,
    ...blocks,
  };
}

async function assertReferences(input: ProjectData) {
  const mediaIds = [...new Set([input.coverId, ...input.gallery.map((g) => g.mediaId)].filter((v): v is string => Boolean(v)))];
  const [media, skills, category] = await Promise.all([
    mediaIds.length ? db.mediaAsset.count({ where: { id: { in: mediaIds }, deletedAt: null } }) : 0,
    input.technologyIds.length ? db.skill.count({ where: { id: { in: input.technologyIds } } }) : 0,
    input.categoryId ? db.projectCategory.count({ where: { id: input.categoryId } }) : 1,
  ]);
  if (media !== mediaIds.length) throw new AppError("VALIDATION", "A selected image no longer exists in the media library.");
  if (skills !== new Set(input.technologyIds).size) throw new AppError("VALIDATION", "A selected technology no longer exists.");
  if (!category) throw new AppError("VALIDATION", "The selected category no longer exists.");
}

export async function createProject(input: ProjectData, actorId: string) {
  await assertReferences(input);
  const slug = await uniqueProjectSlug(input.slug ?? input.title);
  const project = await db.$transaction(async (tx) => {
    const max = await tx.project.aggregate({ _max: { sortOrder: true } });
    const p = await tx.project.create({
      data: { ...scalarData(input), slug, sortOrder: (max._max.sortOrder ?? -1) + 1, publishedAt: input.status === "PUBLISHED" ? new Date() : null },
    });
    await writeRelations(tx, p.id, input);
    await audit({ actorId, action: "project.create", entity: "Project", entityId: p.id, summary: p.title }, tx);
    return p;
  });
  invalidate(TAGS.projects, TAGS.project(slug), TAGS.skills);
  return project;
}

async function writeRelations(tx: Prisma.TransactionClient, projectId: string, input: ProjectData) {
  await tx.projectTechnology.deleteMany({ where: { projectId } });
  await tx.projectMedia.deleteMany({ where: { projectId } });
  const tech = [...new Set(input.technologyIds)];
  if (tech.length) await tx.projectTechnology.createMany({ data: tech.map((skillId, i) => ({ projectId, skillId, sortOrder: i })) });
  const seen = new Set<string>();
  const gallery = input.gallery.filter((g) => !seen.has(g.mediaId) && seen.add(g.mediaId));
  if (gallery.length) await tx.projectMedia.createMany({ data: gallery.map((g, i) => ({ projectId, mediaId: g.mediaId, caption: g.caption, sortOrder: i })) });
}

export async function updateProject(id: string, input: ProjectData, actorId: string) {
  const current = await db.project.findUnique({ where: { id }, select: { slug: true, status: true, publishedAt: true, deletedAt: true } });
  if (!current || current.deletedAt) throw new AppError("NOT_FOUND", "This project no longer exists.");
  await assertReferences(input);
  const slug = input.slug && input.slug !== current.slug ? await uniqueProjectSlug(input.slug, id) : current.slug;
  const project = await db.$transaction(async (tx) => {
    const p = await tx.project.update({
      where: { id },
      data: { ...scalarData(input), slug, publishedAt: input.status === "PUBLISHED" ? (current.publishedAt ?? new Date()) : current.publishedAt },
    });
    await writeRelations(tx, id, input);
    await audit({ actorId, action: "project.update", entity: "Project", entityId: id, summary: p.title }, tx);
    return p;
  });
  invalidate(TAGS.projects, TAGS.project(current.slug), TAGS.project(slug), TAGS.skills);
  return project;
}

export async function setProjectStatus(id: string, status: "DRAFT" | "PUBLISHED", actorId: string) {
  const current = await db.project.findUnique({ where: { id }, select: { slug: true, publishedAt: true, deletedAt: true } });
  if (!current || current.deletedAt) throw new AppError("NOT_FOUND", "This project no longer exists.");
  await db.project.update({ where: { id }, data: { status, publishedAt: status === "PUBLISHED" ? (current.publishedAt ?? new Date()) : current.publishedAt } });
  await audit({ actorId, action: status === "PUBLISHED" ? "project.publish" : "project.unpublish", entity: "Project", entityId: id });
  invalidate(TAGS.projects, TAGS.project(current.slug), TAGS.skills);
}

export async function setProjectFeatured(id: string, featured: boolean, actorId: string) {
  const p = await db.project.update({ where: { id }, data: { featured } });
  await audit({ actorId, action: featured ? "project.feature" : "project.unfeature", entity: "Project", entityId: id });
  invalidate(TAGS.projects, TAGS.project(p.slug));
}

export async function moveProject(id: string, direction: "up" | "down", actorId: string) {
  await db.$transaction(async (tx) => {
    const all = await tx.project.findMany({ where: { deletedAt: null }, select: { id: true, sortOrder: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
    const i = all.findIndex((r) => r.id === id);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= all.length) return;
    [all[i], all[j]] = [all[j]!, all[i]!];
    for (let k = 0; k < all.length; k++) if (all[k]!.sortOrder !== k) await tx.project.update({ where: { id: all[k]!.id }, data: { sortOrder: k } });
  });
  await audit({ actorId, action: "project.reorder", entity: "Project", entityId: id, summary: direction });
  invalidate(TAGS.projects);
}

export async function trashProject(id: string, actorId: string) {
  const p = await db.project.update({ where: { id }, data: { deletedAt: new Date() } });
  await audit({ actorId, action: "project.trash", entity: "Project", entityId: id, summary: p.title });
  invalidate(TAGS.projects, TAGS.project(p.slug), TAGS.skills);
}

export async function restoreProject(id: string, actorId: string) {
  const p = await db.project.update({ where: { id }, data: { deletedAt: null, status: "DRAFT" } });
  await audit({ actorId, action: "project.restore", entity: "Project", entityId: id, summary: `${p.title} (restored as draft)` });
  invalidate(TAGS.projects, TAGS.project(p.slug));
}

export async function purgeProject(id: string, actorId: string) {
  const p = await db.project.findUnique({ where: { id }, select: { deletedAt: true, title: true, slug: true } });
  if (!p) throw new AppError("NOT_FOUND", "Project not found.");
  if (!p.deletedAt) throw new AppError("VALIDATION", "Move the project to the trash before deleting it permanently.");
  await db.project.delete({ where: { id } }); // joins cascade; media files are kept in the library
  await audit({ actorId, action: "project.purge", entity: "Project", entityId: id, summary: p.title });
  invalidate(TAGS.projects, TAGS.project(p.slug), TAGS.skills);
}

export async function duplicateProject(id: string, actorId: string) {
  const src = await db.project.findUnique({ where: { id }, include: { technologies: true, gallery: true } });
  if (!src) throw new AppError("NOT_FOUND", "Project not found.");
  const slug = await uniqueProjectSlug(`${src.slug}-copy`);
  const copy = await db.$transaction(async (tx) => {
    const max = await tx.project.aggregate({ _max: { sortOrder: true } });
    const { id: _id, createdAt: _c, updatedAt: _u, deletedAt: _d, publishedAt: _p, slug: _s, sortOrder: _o, technologies, gallery, ...rest } = src;
    const p = await tx.project.create({
      data: {
        ...(rest as unknown as Prisma.ProjectUncheckedCreateInput),
        title: `${src.title} (copy)`,
        slug,
        status: "DRAFT",
        featured: false,
        sortOrder: (max._max.sortOrder ?? -1) + 1,
      },
    });
    if (technologies.length) await tx.projectTechnology.createMany({ data: technologies.map((t) => ({ projectId: p.id, skillId: t.skillId, sortOrder: t.sortOrder })) });
    if (gallery.length) await tx.projectMedia.createMany({ data: gallery.map((g) => ({ projectId: p.id, mediaId: g.mediaId, caption: g.caption, sortOrder: g.sortOrder })) });
    await audit({ actorId, action: "project.duplicate", entity: "Project", entityId: p.id, summary: `from ${src.title}` }, tx);
    return p;
  });
  return copy;
}

export async function listProjects(opts: { q?: string; filter: ProjectListFilter; page: number; pageSize?: number }) {
  const pageSize = Math.min(50, opts.pageSize ?? 25);
  const where: Prisma.ProjectWhereInput = {
    deletedAt: opts.filter === "trash" ? { not: null } : null,
    ...(opts.filter === "published" ? { status: "PUBLISHED" } : opts.filter === "draft" ? { status: "DRAFT" } : {}),
    ...(opts.q ? { OR: [{ title: { contains: opts.q, mode: "insensitive" } }, { summary: { contains: opts.q, mode: "insensitive" } }, { slug: { contains: opts.q, mode: "insensitive" } }] } : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.project.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      skip: (opts.page - 1) * pageSize,
      take: pageSize,
      select: { id: true, title: true, slug: true, status: true, featured: true, updatedAt: true, year: true, category: { select: { name: true } }, cover: { select: { key: true } }, _count: { select: { events: { where: { type: "PROJECT_VIEW" } } } } },
    }),
    db.project.count({ where }),
    db.project.groupBy({ by: ["status"], where: { deletedAt: null }, _count: true }),
  ]);
  return {
    rows: rows.map((r) => ({ ...r, coverUrl: r.cover ? storage().publicUrl(r.cover.key) : null, views: r._count.events })),
    total,
    page: opts.page,
    pageSize,
    counts: { published: counts.find((c) => c.status === "PUBLISHED")?._count ?? 0, draft: counts.find((c) => c.status === "DRAFT")?._count ?? 0 },
  };
}

export async function getProjectForEditor(id: string) {
  const p = await db.project.findUnique({
    where: { id },
    include: {
      cover: true,
      technologies: { orderBy: { sortOrder: "asc" } },
      gallery: { orderBy: { sortOrder: "asc" }, include: { media: true } },
    },
  });
  if (!p) return null;
  const blocks = Object.fromEntries(CASE_STUDY_FIELDS.map((f) => [f.key, parseBlocks(p[f.key])]));
  const blockMediaIds = Object.values(blocks).flat().flatMap((b) => (b.type === "image" ? [b.mediaId] : []));
  const blockMedia = blockMediaIds.length ? await db.mediaAsset.findMany({ where: { id: { in: blockMediaIds } } }) : [];
  const preview = (m: { id: string; key: string; filename: string; kind: "IMAGE" | "DOCUMENT" }) => ({ url: storage().publicUrl(m.key), filename: m.filename, kind: m.kind });
  return {
    id: p.id,
    deleted: Boolean(p.deletedAt),
    values: {
      title: p.title,
      slug: p.slug,
      summary: p.summary,
      status: p.status,
      state: p.state,
      featured: p.featured,
      year: p.year ?? "",
      role: p.role ?? "",
      client: p.client ?? "",
      liveUrl: p.liveUrl ?? "",
      repoUrl: p.repoUrl ?? "",
      categoryId: p.categoryId ?? "",
      coverId: p.coverId ?? "",
      technologyIds: p.technologies.map((t) => t.skillId),
      gallery: p.gallery.map((g) => ({ mediaId: g.mediaId, caption: g.caption ?? "" })),
      seoTitle: p.seoTitle ?? "",
      seoDescription: p.seoDescription ?? "",
      canonicalUrl: p.canonicalUrl ?? "",
      noIndex: p.noIndex,
      ...blocks,
    },
    previews: Object.fromEntries([...(p.cover ? [p.cover] : []), ...p.gallery.map((g) => g.media), ...blockMedia].map((m) => [m.id, preview(m)])),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export async function projectEditorOptions() {
  const [categories, skills] = await Promise.all([
    db.projectCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.skill.findMany({ orderBy: [{ name: "asc" }], select: { id: true, name: true, category: { select: { name: true } } } }),
  ]);
  return { categories: categories.map((c) => ({ value: c.id, label: c.name })), skills: skills.map((s) => ({ value: s.id, label: s.name, group: s.category?.name ?? "Other" })) };
}
