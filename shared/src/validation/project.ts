import { z } from "zod";
import { blocksSchema } from "../content/blocks";

const optStr = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
const optUrl = optStr(500).refine((v) => v === null || /^https?:\/\//i.test(v), "Use a full URL starting with https://");

export const CASE_STUDY_FIELDS = [
  { key: "overview", label: "Overview", hint: "What the project is, for whom, and the context." },
  { key: "problem", label: "Problem statement", hint: "The problem or need the project addresses." },
  { key: "objectives", label: "Objectives", hint: "What success looked like." },
  { key: "architecture", label: "Architecture", hint: "System design, components and data flow." },
  { key: "decisions", label: "Technical decisions", hint: "Key choices and their trade-offs." },
  { key: "implementation", label: "Implementation", hint: "How it was built." },
  { key: "features", label: "Key features", hint: "The most important capabilities." },
  { key: "challenges", label: "Challenges", hint: "Difficulties and how they were solved." },
  { key: "outcomes", label: "Outcomes", hint: "Results, impact and lessons. Only real, verifiable results." },
] as const;

export type CaseStudyKey = (typeof CASE_STUDY_FIELDS)[number]["key"];

export const projectSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(140),
  slug: z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-z0-9-]*$/, "Lowercase letters, numbers and hyphens only.")
    .optional()
    .transform((v) => v || undefined),
  summary: z.string().trim().min(10, "Write a one or two sentence summary (10+ characters).").max(400),
  status: z.enum(["DRAFT", "PUBLISHED"]),
  state: z.enum(["IN_PROGRESS", "LIVE", "MAINTAINED", "ARCHIVED", "CONCEPT"]),
  featured: z.boolean(),
  year: z
    .union([z.literal(""), z.null(), z.undefined(), z.coerce.number().int().min(1990).max(2100)])
    .transform((v) => (typeof v === "number" ? v : null)),
  role: optStr(120),
  client: optStr(120),
  liveUrl: optUrl,
  repoUrl: optUrl,
  categoryId: optStr(40),
  coverId: optStr(40),
  technologyIds: z.array(z.string().min(1).max(40)).max(40),
  gallery: z.array(z.object({ mediaId: z.string().min(1).max(40), caption: optStr(200) })).max(40),
  overview: blocksSchema,
  problem: blocksSchema,
  objectives: blocksSchema,
  architecture: blocksSchema,
  decisions: blocksSchema,
  implementation: blocksSchema,
  features: blocksSchema,
  challenges: blocksSchema,
  outcomes: blocksSchema,
  seoTitle: optStr(70),
  seoDescription: optStr(170),
  canonicalUrl: optUrl,
  noIndex: z.boolean(),
});

export type ProjectInput = z.input<typeof projectSchema>;
export type ProjectData = z.output<typeof projectSchema>;
