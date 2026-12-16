import { db } from "../db";
import { cached, TAGS } from "../cache";
import { toPublicMedia, type PublicMedia } from "../storage";
import { parseBlocks, referencedMedia, type Block } from "@shared/content/blocks";
import { PAGE_REGISTRY, type PageKey, type ResolvedSection } from "@shared/content/sections";

/**
 * Read models for the public portfolio. Every query is restricted to published,
 * non-deleted, visible content, so drafts cannot leak. Results are cached by tag and
 * invalidated by console mutations. Dates are ISO strings (cache-serialisable).
 */

const mediaSelect = { id: true, key: true, alt: true, title: true, filename: true, width: true, height: true, mimeType: true } as const;
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

// ── Site chrome (layout) ───────────────────────────────────────────────────

export const getSiteChrome = cached(
  async () => {
    const [settings, profile, navigation, social, seo] = await Promise.all([
      db.siteSettings.findUnique({ where: { id: "site" } }),
      db.profile.findUnique({
        where: { id: "profile" },
        select: { fullName: true, title: true, email: true, showEmail: true, phone: true, showPhone: true, location: true, availability: true, availabilityNote: true },
      }),
      db.navigationItem.findMany({ where: { visible: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], take: 20 }),
      db.socialLink.findMany({ where: { visible: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], take: 20 }),
      db.seoSettings.findUnique({ where: { id: "seo" }, include: { ogImage: { select: mediaSelect } } }),
    ]);
    return {
      settings: {
        siteName: settings?.siteName ?? "The Signal Atelier",
        introEnabled: settings?.introEnabled ?? true,
        backgroundMode: settings?.backgroundMode ?? "FULL",
        customCursor: settings?.customCursor ?? true,
        smoothScroll: settings?.smoothScroll ?? true,
        contactEnabled: settings?.contactEnabled ?? true,
        contactIntro: settings?.contactIntro ?? null,
        footerStatement: settings?.footerStatement ?? null,
        copyrightName: settings?.copyrightName ?? null,
        showArchive: settings?.showArchive ?? true,
        maintenanceMode: settings?.maintenanceMode ?? false,
      },
      profile: profile
        ? {
            fullName: profile.fullName,
            title: profile.title,
            email: profile.showEmail ? profile.email : null,
            phone: profile.showPhone ? profile.phone : null,
            location: profile.location,
            availability: profile.availability,
            availabilityNote: profile.availabilityNote,
          }
        : null,
      navigation: navigation.map((n) => ({ id: n.id, label: n.label, href: n.href, channel: n.channel, external: n.external })),
      social: social.map((s) => ({ id: s.id, platform: s.platform, label: s.label, url: s.url })),
      seo: seo
        ? {
            titleTemplate: seo.titleTemplate,
            defaultTitle: seo.defaultTitle,
            description: seo.description,
            canonicalBase: seo.canonicalBase,
            allowIndexing: seo.allowIndexing,
            twitterHandle: seo.twitterHandle,
            ogImage: toPublicMedia(seo.ogImage),
          }
        : null,
    };
  },
  ["site-chrome"],
  [TAGS.settings, TAGS.profile, TAGS.navigation, TAGS.social, TAGS.seo],
);

export type SiteChrome = Awaited<ReturnType<typeof getSiteChrome>>;

// ── Profile ────────────────────────────────────────────────────────────────

export const getProfile = cached(
  async () => {
    const p = await db.profile.findUnique({
      where: { id: "profile" },
      include: { portrait: { select: mediaSelect }, cv: { select: mediaSelect } },
    });
    if (!p) return null;
    return {
      fullName: p.fullName,
      title: p.title,
      headline: p.headline,
      positioning: p.positioning,
      summary: p.summary,
      bio: parseBlocks(p.bio),
      philosophy: p.philosophy,
      approach: p.approach,
      interests: p.interests,
      location: p.location,
      availability: p.availability,
      availabilityNote: p.availabilityNote,
      primaryCta: p.primaryCtaLabel && p.primaryCtaHref ? { label: p.primaryCtaLabel, href: p.primaryCtaHref } : null,
      secondaryCta: p.secondaryCtaLabel && p.secondaryCtaHref ? { label: p.secondaryCtaLabel, href: p.secondaryCtaHref } : null,
      portrait: toPublicMedia(p.portrait),
      cv: toPublicMedia(p.cv),
    };
  },
  ["profile"],
  [TAGS.profile],
);
export type PublicProfile = NonNullable<Awaited<ReturnType<typeof getProfile>>>;

// ── Pages ──────────────────────────────────────────────────────────────────

export const getPageContent = cached(
  async (key: PageKey) => {
    const def = PAGE_REGISTRY[key];
    const page = await db.page.findUnique({ where: { key }, include: { sections: true } });
    const sections: Record<string, ResolvedSection> = {};
    Object.entries(def.sections).forEach(([sectionKey, sDef], index) => {
      const row = page?.sections.find((s) => s.key === sectionKey);
      const d = sDef.defaults as Record<string, string | undefined>;
      sections[sectionKey] = {
        key: sectionKey,
        eyebrow: row ? row.eyebrow : (d.eyebrow ?? null),
        heading: row ? row.heading : (d.heading ?? null),
        body: row ? row.body : (d.body ?? null),
        ctaLabel: row ? row.ctaLabel : (d.ctaLabel ?? null),
        ctaHref: row ? row.ctaHref : (d.ctaHref ?? null),
        visible: row ? row.visible : true,
        sortOrder: row ? row.sortOrder : index,
      };
    });
    return {
      title: page?.title ?? def.title,
      seoTitle: page?.seoTitle ?? null,
      seoDescription: page?.seoDescription ?? null,
      noIndex: page?.noIndex ?? false,
      sections,
    };
  },
  ["page-content"],
  [TAGS.pages],
);

// ── Projects ───────────────────────────────────────────────────────────────

const publishedProject = { status: "PUBLISHED", deletedAt: null } as const;

const projectListInclude = {
  category: { select: { name: true, slug: true } },
  cover: { select: mediaSelect },
  technologies: { orderBy: { sortOrder: "asc" }, include: { skill: { select: { name: true, slug: true } } } },
} as const;

type ProjectListRow = Awaited<ReturnType<typeof db.project.findMany<{ include: typeof projectListInclude }>>>[number];

function toProjectCard(p: ProjectListRow) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    year: p.year,
    role: p.role,
    state: p.state,
    featured: p.featured,
    liveUrl: p.liveUrl,
    repoUrl: p.repoUrl,
    category: p.category,
    cover: toPublicMedia(p.cover),
    technologies: p.technologies.map((t) => t.skill),
  };
}
export type ProjectCard = ReturnType<typeof toProjectCard>;

export const getPublishedProjects = cached(
  async (categorySlug?: string) => {
    const rows = await db.project.findMany({
      where: { ...publishedProject, ...(categorySlug ? { category: { slug: categorySlug } } : {}) },
      include: projectListInclude,
      orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }],
      take: 100,
    });
    return rows.map(toProjectCard);
  },
  ["projects-published"],
  [TAGS.projects],
);

export const getHomeProjects = cached(
  async () => {
    const rows = await db.project.findMany({
      where: publishedProject,
      include: projectListInclude,
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { publishedAt: "desc" }],
      take: 6,
    });
    const total = await db.project.count({ where: publishedProject });
    return { projects: rows.map(toProjectCard), total };
  },
  ["projects-home"],
  [TAGS.projects],
);

export const getProjectCategories = cached(
  async () => {
    const cats = await db.projectCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { projects: { where: publishedProject } } } },
    });
    return cats.filter((c) => c._count.projects > 0).map((c) => ({ name: c.name, slug: c.slug, count: c._count.projects }));
  },
  ["project-categories"],
  [TAGS.projects],
);

const CASE_SECTIONS = [
  ["overview", "Overview"],
  ["problem", "Problem"],
  ["objectives", "Objectives"],
  ["architecture", "Architecture"],
  ["decisions", "Technical decisions"],
  ["implementation", "Implementation"],
  ["features", "Key features"],
  ["challenges", "Challenges"],
  ["outcomes", "Outcomes"],
] as const;

export const getProjectBySlug = (slug: string) =>
  cached(
    async () => {
      const p = await db.project.findFirst({
        where: { slug, ...publishedProject },
        include: {
          ...projectListInclude,
          gallery: { orderBy: { sortOrder: "asc" }, include: { media: { select: mediaSelect } } },
        },
      });
      if (!p) return null;

      const sections = CASE_SECTIONS.map(([key, label]) => ({ key, label, blocks: parseBlocks(p[key]) })).filter((s) => s.blocks.length > 0);
      const blockMediaIds = sections.flatMap((s) => referencedMedia(s.blocks));
      const blockMedia = blockMediaIds.length
        ? await db.mediaAsset.findMany({ where: { id: { in: blockMediaIds }, deletedAt: null }, select: mediaSelect })
        : [];

      const ordered = await db.project.findMany({
        where: publishedProject,
        select: { slug: true, title: true },
        orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }],
        take: 200,
      });
      const idx = ordered.findIndex((o) => o.slug === slug);
      const next = ordered.length > 1 ? ordered[(idx + 1) % ordered.length] : null;

      return {
        ...toProjectCard(p),
        client: p.client,
        sections,
        gallery: p.gallery.map((g) => ({ caption: g.caption, media: toPublicMedia(g.media)! })),
        media: Object.fromEntries(blockMedia.map((m) => [m.id, toPublicMedia(m)!])) as Record<string, PublicMedia>,
        index: idx + 1,
        total: ordered.length,
        next: next && next.slug !== slug ? next : null,
        seo: { title: p.seoTitle, description: p.seoDescription, canonicalUrl: p.canonicalUrl, noIndex: p.noIndex },
        publishedAt: iso(p.publishedAt),
        updatedAt: iso(p.updatedAt),
      };
    },
    ["project", slug],
    [TAGS.projects, TAGS.project(slug)],
  )();

export type PublicProject = NonNullable<Awaited<ReturnType<typeof getProjectBySlug>>>;
export type CaseSection = { key: string; label: string; blocks: Block[] };

export const getPublishedSlugs = cached(
  async () => db.project.findMany({ where: publishedProject, select: { slug: true, updatedAt: true, noIndex: true }, take: 1000 }).then((r) => r.map((x) => ({ slug: x.slug, updatedAt: iso(x.updatedAt)!, noIndex: x.noIndex }))),
  ["project-slugs"],
  [TAGS.projects],
);

// ── Experience / education ─────────────────────────────────────────────────

export const getExperience = cached(
  async () => {
    const rows = await db.experience.findMany({
      where: { visible: true, deletedAt: null },
      orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
      take: 50,
    });
    return rows.map((e) => ({
      id: e.id,
      organization: e.organization,
      position: e.position,
      employmentType: e.employmentType,
      location: e.location,
      url: e.url,
      startDate: iso(e.startDate)!,
      endDate: iso(e.endDate),
      isCurrent: e.isCurrent,
      description: e.description,
      achievements: e.achievements,
    }));
  },
  ["experience"],
  [TAGS.experience],
);
export type PublicExperience = Awaited<ReturnType<typeof getExperience>>[number];

export const getEducation = cached(
  async () => {
    const rows = await db.education.findMany({ where: { visible: true, deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }], take: 30 });
    return rows.map((e) => ({
      id: e.id,
      institution: e.institution,
      degree: e.degree,
      field: e.field,
      location: e.location,
      startDate: iso(e.startDate)!,
      endDate: iso(e.endDate),
      isCurrent: e.isCurrent,
      description: e.description,
    }));
  },
  ["education"],
  [TAGS.education],
);
export type PublicEducation = Awaited<ReturnType<typeof getEducation>>[number];

// ── Skills spectrum ────────────────────────────────────────────────────────

export const getSkillSpectrum = cached(
  async () => {
    const categories = await db.skillCategory.findMany({
      where: { visible: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        skills: {
          where: { visible: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          include: { _count: { select: { projects: { where: { project: publishedProject } } } } },
        },
      },
    });
    const uncategorised = await db.skill.findMany({
      where: { visible: true, categoryId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { projects: { where: { project: publishedProject } } } } },
    });
    const shape = (s: (typeof uncategorised)[number]) => ({ id: s.id, name: s.name, slug: s.slug, sinceYear: s.sinceYear, context: s.context, projectCount: s._count.projects });
    const bands = categories.filter((c) => c.skills.length > 0).map((c) => ({ id: c.id, name: c.name, slug: c.slug, skills: c.skills.map(shape) }));
    if (uncategorised.length) bands.push({ id: "other", name: "Other", slug: "other", skills: uncategorised.map(shape) });
    return bands;
  },
  ["skills-spectrum"],
  [TAGS.skills, TAGS.projects],
);
export type SpectrumBand = Awaited<ReturnType<typeof getSkillSpectrum>>[number];

// ── Archive ────────────────────────────────────────────────────────────────

export const getArchive = cached(
  async () => {
    const live = { visible: true, deletedAt: null };
    const [certifications, achievements, services, testimonials] = await Promise.all([
      db.certification.findMany({ where: live, orderBy: [{ sortOrder: "asc" }, { issuedAt: "desc" }], take: 50, include: { media: { select: mediaSelect } } }),
      db.achievement.findMany({ where: live, orderBy: [{ sortOrder: "asc" }, { date: "desc" }], take: 50, include: { media: { select: mediaSelect } } }),
      db.service.findMany({ where: live, orderBy: { sortOrder: "asc" }, take: 20 }),
      db.testimonial.findMany({ where: { status: "PUBLISHED", deletedAt: null }, orderBy: { sortOrder: "asc" }, take: 20, include: { avatar: { select: mediaSelect } } }),
    ]);
    return {
      certifications: certifications.map((c) => ({ id: c.id, name: c.name, issuer: c.issuer, issuedAt: iso(c.issuedAt), expiresAt: iso(c.expiresAt), credentialId: c.credentialId, verificationUrl: c.verificationUrl, media: toPublicMedia(c.media) })),
      achievements: achievements.map((a) => ({ id: a.id, title: a.title, issuer: a.issuer, date: iso(a.date), description: a.description, url: a.url, media: toPublicMedia(a.media) })),
      services: services.map((s) => ({ id: s.id, title: s.title, description: s.description, deliverables: s.deliverables })),
      testimonials: testimonials.map((t) => ({ id: t.id, authorName: t.authorName, authorRole: t.authorRole, company: t.company, quote: t.quote, sourceUrl: t.sourceUrl, avatar: toPublicMedia(t.avatar) })),
    };
  },
  ["archive"],
  [TAGS.archive],
);
export type PublicArchive = Awaited<ReturnType<typeof getArchive>>;

export function archiveIsEmpty(a: PublicArchive) {
  return !a.certifications.length && !a.achievements.length && !a.services.length && !a.testimonials.length;
}
