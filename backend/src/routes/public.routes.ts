import { Router } from "express";
import { z } from "zod";
import { handle } from "../http/handler";
import { AppError } from "../errors";
import { clientIp, userAgent } from "../request";
import { submitContact } from "../services/contact.service";
import {
  getArchive,
  getEducation,
  getExperience,
  getHomeProjects,
  getPageContent,
  getProfile,
  getProjectBySlug,
  getProjectCategories,
  getPublishedProjects,
  getSiteChrome,
  getSkillSpectrum,
} from "../services/public.service";
import { notFoundMeta, pageMeta, personJsonLd, projectJsonLd, projectMeta } from "../seo";
import { contactSchema } from "@shared/validation/contact";

/**
 * /api/public — read models for every public page (what the server-rendered pages used
 * to load), each with its document metadata. Only published, visible content is returned.
 */
export const publicRouter = Router();

// Let the CDN answer public reads instantly and refresh them in the background.
publicRouter.use((req, res, next) => {
  if (req.method === "GET") res.set("Vercel-CDN-Cache-Control", "public, s-maxage=30, stale-while-revalidate=86400");
  next();
});

const slugSchema = z.string().regex(/^[a-z0-9-]{1,80}$/);

publicRouter.get("/chrome", handle(null, "none", () => getSiteChrome()));

publicRouter.get(
  "/home",
  handle(null, "none", async () => {
    const [chrome, profile, page, home, experience, spectrum, archive, meta, education] = await Promise.all([
      getSiteChrome(),
      getProfile(),
      getPageContent("home"),
      getHomeProjects(),
      getExperience(),
      getSkillSpectrum(),
      getArchive(),
      pageMeta("home"),
      getEducation(),
    ]);
    const jsonLd = profile
      ? [
          await personJsonLd({
            name: profile.fullName,
            jobTitle: profile.title,
            description: profile.positioning ?? profile.summary,
            sameAs: chrome.social.map((s) => s.url),
            image: profile.portrait?.url,
          }),
        ]
      : [];
    return { profile, page, home, experience, spectrum, archive, education, meta: { ...meta, jsonLd } };
  }),
);

publicRouter.get(
  "/about",
  handle(null, "none", async () => {
    const [profile, page, meta] = await Promise.all([getProfile(), getPageContent("about"), pageMeta("about")]);
    if (!profile) throw new AppError("NOT_FOUND", "Not found.");
    return { profile, page, meta };
  }),
);

publicRouter.get(
  "/projects",
  handle(z.object({ category: z.string().optional() }), "query", async ({ category }) => {
    const slug = category && slugSchema.safeParse(category).success ? category : undefined;
    const [page, projects, categories, meta] = await Promise.all([getPageContent("projects"), getPublishedProjects(slug), getProjectCategories(), pageMeta("projects")]);
    return { page, projects, categories, category: slug ?? null, meta };
  }),
);

publicRouter.get(
  "/projects/:slug",
  handle(null, "none", async (_i, req) => {
    const slug = String(req.params.slug ?? "");
    const project = slugSchema.safeParse(slug).success ? await getProjectBySlug(slug) : null;
    if (!project) throw new AppError("NOT_FOUND", "Not found.");
    const profile = await getProfile();
    const meta = await projectMeta(project);
    return { project, meta: { ...meta, jsonLd: [await projectJsonLd(project, profile?.fullName ?? null)] } };
  }),
);

publicRouter.get(
  "/experience",
  handle(null, "none", async () => {
    const [page, experience, education, meta] = await Promise.all([getPageContent("experience"), getExperience(), getEducation(), pageMeta("experience")]);
    return { page, experience, education, meta };
  }),
);

publicRouter.get(
  "/skills",
  handle(null, "none", async () => {
    const [page, bands, meta] = await Promise.all([getPageContent("skills"), getSkillSpectrum(), pageMeta("skills")]);
    return { page, bands, meta };
  }),
);

publicRouter.get(
  "/contact",
  handle(null, "none", async () => {
    const [page, meta] = await Promise.all([getPageContent("contact"), pageMeta("contact")]);
    return { page, meta };
  }),
);

publicRouter.get("/not-found", handle(null, "none", async () => ({ meta: await notFoundMeta() })));

publicRouter.post(
  "/contact",
  handle(contactSchema, "body", async (input, req) => {
    await submitContact(input, { ip: clientIp(req), userAgent: userAgent(req) });
    return { received: true as const };
  }),
);
