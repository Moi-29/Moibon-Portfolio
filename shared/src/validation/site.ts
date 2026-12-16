import { z } from "zod";
import { blocksSchema } from "../content/blocks";
import { PAGE_REGISTRY } from "../content/sections";

const optStr = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
const href = optStr(500).refine((v) => v === null || /^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(v), "Use https://…, mailto:…, /path or #section");
const optUrl = optStr(500).refine((v) => v === null || /^https?:\/\//i.test(v), "Use a full URL starting with https://");

export const profileSchema = z
  .object({
    fullName: z.string().trim().min(2, "Your name is required.").max(120),
    title: z.string().trim().min(2, "A professional title is required.").max(120),
    headline: optStr(200),
    positioning: optStr(400),
    summary: optStr(800),
    bio: blocksSchema,
    philosophy: optStr(1000),
    approach: optStr(1000),
    interests: z.array(z.string().trim().min(1).max(60)).max(20),
    location: optStr(120),
    email: optStr(254).refine((v) => v === null || z.string().email().safeParse(v).success, "Enter a valid email address."),
    phone: optStr(40),
    showEmail: z.boolean(),
    showPhone: z.boolean(),
    availability: z.enum(["AVAILABLE", "SELECTIVE", "UNAVAILABLE"]),
    availabilityNote: optStr(120),
    primaryCtaLabel: optStr(40),
    primaryCtaHref: href,
    secondaryCtaLabel: optStr(40),
    secondaryCtaHref: href,
    portraitId: optStr(40),
    cvId: optStr(40),
  })
  .refine((v) => Boolean(v.primaryCtaLabel) === Boolean(v.primaryCtaHref), { message: "Provide both a label and a link, or neither.", path: ["primaryCtaHref"] })
  .refine((v) => Boolean(v.secondaryCtaLabel) === Boolean(v.secondaryCtaHref), { message: "Provide both a label and a link, or neither.", path: ["secondaryCtaHref"] })
  .refine((v) => !v.showPhone || Boolean(v.phone), { message: "Add a phone number or hide it.", path: ["phone"] });

export const siteSettingsSchema = z.object({
  siteName: z.string().trim().min(2).max(80),
  introEnabled: z.boolean(),
  backgroundMode: z.enum(["FULL", "CALM", "STATIC"]),
  customCursor: z.boolean(),
  smoothScroll: z.boolean(),
  contactEnabled: z.boolean(),
  contactIntro: optStr(400),
  footerStatement: optStr(200),
  copyrightName: optStr(120),
  showArchive: z.boolean(),
  maintenanceMode: z.boolean(),
});

export const seoSettingsSchema = z.object({
  titleTemplate: z.string().trim().max(120).refine((v) => v.includes("%s"), "The template must contain %s (where the page title goes)."),
  defaultTitle: z.string().trim().min(2).max(120),
  description: optStr(170),
  canonicalBase: optUrl,
  ogImageId: optStr(40),
  allowIndexing: z.boolean(),
  twitterHandle: optStr(40).refine((v) => v === null || /^@?[A-Za-z0-9_]{1,15}$/.test(v), "Use a handle like @name"),
});

const pageKeys = Object.keys(PAGE_REGISTRY) as [keyof typeof PAGE_REGISTRY, ...(keyof typeof PAGE_REGISTRY)[]];

export const pageSectionSchema = z.object({
  pageKey: z.enum(pageKeys),
  sectionKey: z.string().min(1).max(40),
  eyebrow: optStr(60),
  heading: optStr(160),
  body: optStr(1200),
  ctaLabel: optStr(40),
  ctaHref: href,
  visible: z.boolean(),
});

export const pageMetaSchema = z.object({
  pageKey: z.enum(pageKeys),
  seoTitle: optStr(70),
  seoDescription: optStr(170),
  noIndex: z.boolean(),
});
