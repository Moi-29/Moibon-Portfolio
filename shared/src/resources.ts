import { z } from "zod";

/**
 * One typed definition per "simple" content entity. Drives both the console UI
 * (ResourceManager: list columns + form fields) and server validation, so CRUD is
 * implemented once rather than duplicated per entity.
 */

export type FieldDef =
  | { name: string; label: string; kind: "text" | "url" | "email"; required?: boolean; placeholder?: string; hint?: string; span?: 1 | 2 }
  | { name: string; label: string; kind: "textarea"; required?: boolean; rows?: number; hint?: string; span?: 1 | 2 }
  | { name: string; label: string; kind: "date"; required?: boolean; hint?: string; span?: 1 | 2 }
  | { name: string; label: string; kind: "number"; required?: boolean; min?: number; max?: number; hint?: string; span?: 1 | 2 }
  | { name: string; label: string; kind: "switch"; hint?: string; span?: 1 | 2 }
  | { name: string; label: string; kind: "select"; options: { value: string; label: string }[]; required?: boolean; hint?: string; span?: 1 | 2 }
  | { name: string; label: string; kind: "relation"; relation: "skillCategory"; hint?: string; span?: 1 | 2 }
  | { name: string; label: string; kind: "tags"; hint?: string; span?: 1 | 2 }
  | { name: string; label: string; kind: "media"; accept: "image" | "any"; hint?: string; span?: 1 | 2 };

export type ColumnDef = { name: string; label: string; format?: "date" | "month" | "bool" | "status" | "relation" | "tags" };

export type ResourceDef = {
  key: ResourceKey;
  label: string;
  singular: string;
  description: string;
  emptyMessage: string;
  fields: FieldDef[];
  columns: ColumnDef[];
  /** Field shown as the row title. */
  titleField: string;
  softDelete: boolean;
  /** Visibility flag: boolean `visible`, or `status` (DRAFT/PUBLISHED). */
  visibility: "visible" | "status" | null;
  orderable: boolean;
  searchFields: string[];
  minRole: "ADMIN" | "EDITOR";
};

// ── Shared schema helpers ──────────────────────────────────────────────────
const str = (max: number) => z.string().trim().max(max);
const req = (max: number, label = "This field") => z.string().trim().min(1, `${label} is required.`).max(max);
const optStr = (max: number) => str(max).optional().transform((v) => (v ? v : null));
const optUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\//i.test(v), "Use a full URL starting with https://");
const reqUrl = z.string().trim().min(1, "URL is required.").max(500).refine((v) => /^https?:\/\//i.test(v) || /^\/(?!\/)/.test(v) || /^mailto:/.test(v), "Use https://…, mailto:… or a /relative path");
const date = (msg = "Date is required.") => z.coerce.date({ errorMap: () => ({ message: msg }) });
const optDate = z
  .union([z.literal(""), z.null(), z.undefined(), z.coerce.date()])
  .transform((v) => (v instanceof Date ? v : null));
const tags = z.array(z.string().trim().min(1).max(200)).max(30).default([]);
const optId = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));
const slugField = z.string().trim().max(80).regex(/^[a-z0-9-]*$/, "Lowercase letters, numbers and hyphens only.").optional();

const EMPLOYMENT = [
  { value: "FULL_TIME", label: "Full-time" },
  { value: "PART_TIME", label: "Part-time" },
  { value: "CONTRACT", label: "Contract" },
  { value: "FREELANCE", label: "Freelance" },
  { value: "INTERNSHIP", label: "Internship" },
  { value: "VOLUNTEER", label: "Volunteer" },
];

// ── Schemas ────────────────────────────────────────────────────────────────
export const resourceSchemas = {
  experience: z
    .object({
      organization: req(150, "Organization"),
      position: req(150, "Position"),
      employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "FREELANCE", "INTERNSHIP", "VOLUNTEER"]),
      location: optStr(120),
      url: optUrl,
      startDate: date("Start date is required."),
      endDate: optDate,
      isCurrent: z.boolean().default(false),
      description: optStr(2000),
      achievements: tags,
      visible: z.boolean().default(true),
    })
    .refine((v) => v.isCurrent || !v.endDate || v.endDate >= v.startDate, { message: "End date must be after the start date.", path: ["endDate"] }),
  education: z
    .object({
      institution: req(150, "Institution"),
      degree: req(150, "Degree"),
      field: optStr(150),
      location: optStr(120),
      startDate: date("Start date is required."),
      endDate: optDate,
      isCurrent: z.boolean().default(false),
      description: optStr(2000),
      visible: z.boolean().default(true),
    })
    .refine((v) => v.isCurrent || !v.endDate || v.endDate >= v.startDate, { message: "End date must be after the start date.", path: ["endDate"] }),
  certification: z.object({
    name: req(200, "Name"),
    issuer: req(150, "Issuer"),
    issuedAt: optDate,
    expiresAt: optDate,
    credentialId: optStr(120),
    verificationUrl: optUrl,
    mediaId: optId,
    visible: z.boolean().default(true),
  }),
  achievement: z.object({
    title: req(200, "Title"),
    issuer: optStr(150),
    date: optDate,
    description: optStr(1000),
    url: optUrl,
    mediaId: optId,
    visible: z.boolean().default(true),
  }),
  service: z.object({
    title: req(120, "Title"),
    description: req(1000, "Description"),
    deliverables: tags,
    visible: z.boolean().default(true),
  }),
  testimonial: z.object({
    authorName: req(120, "Author name"),
    authorRole: optStr(120),
    company: optStr(120),
    quote: req(1500, "Quote"),
    sourceUrl: optUrl,
    avatarId: optId,
    status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  }),
  socialLink: z.object({
    platform: req(40, "Platform"),
    label: req(60, "Label"),
    url: reqUrl,
    visible: z.boolean().default(true),
  }),
  skillCategory: z.object({ name: req(80, "Name"), slug: slugField, visible: z.boolean().default(true) }),
  skill: z.object({
    name: req(80, "Name"),
    slug: slugField,
    categoryId: optId,
    sinceYear: z
      .union([z.literal(""), z.null(), z.undefined(), z.coerce.number().int().min(1970).max(2100)])
      .transform((v) => (typeof v === "number" ? v : null)),
    context: optStr(300),
    visible: z.boolean().default(true),
  }),
  projectCategory: z.object({ name: req(80, "Name"), slug: slugField }),
  navigationItem: z.object({
    label: req(40, "Label"),
    href: reqUrl,
    channel: optStr(40),
    external: z.boolean().default(false),
    visible: z.boolean().default(true),
  }),
} as const;

export type ResourceKey = keyof typeof resourceSchemas;
export type ResourceInput<K extends ResourceKey> = z.input<(typeof resourceSchemas)[K]>;

// ── UI definitions ─────────────────────────────────────────────────────────
export const RESOURCES: Record<ResourceKey, ResourceDef> = {
  experience: {
    key: "experience",
    label: "Experience",
    singular: "role",
    description: "Professional roles shown on the Trace (Experience) channel.",
    emptyMessage: "Add your first role — it appears on the public Experience trace once visible.",
    titleField: "position",
    softDelete: true,
    visibility: "visible",
    orderable: true,
    searchFields: ["organization", "position"],
    minRole: "EDITOR",
    columns: [
      { name: "organization", label: "Organization" },
      { name: "startDate", label: "Start", format: "month" },
      { name: "endDate", label: "End", format: "month" },
    ],
    fields: [
      { name: "position", label: "Position", kind: "text", required: true },
      { name: "organization", label: "Organization", kind: "text", required: true },
      { name: "employmentType", label: "Employment type", kind: "select", options: EMPLOYMENT, required: true },
      { name: "location", label: "Location", kind: "text", placeholder: "City, Country · Remote" },
      { name: "startDate", label: "Start date", kind: "date", required: true },
      { name: "endDate", label: "End date", kind: "date", hint: "Leave empty for a current role." },
      { name: "isCurrent", label: "Current position", kind: "switch" },
      { name: "url", label: "Organization website", kind: "url" },
      { name: "description", label: "Description", kind: "textarea", rows: 4, span: 2 },
      { name: "achievements", label: "Achievements", kind: "tags", hint: "One per line. Shown as a list under the role.", span: 2 },
      { name: "visible", label: "Visible on the public site", kind: "switch", span: 2 },
    ],
  },
  education: {
    key: "education",
    label: "Education",
    singular: "record",
    description: "Degrees and formal education, shown on the Experience page.",
    emptyMessage: "Add a degree or programme to show your education.",
    titleField: "degree",
    softDelete: true,
    visibility: "visible",
    orderable: true,
    searchFields: ["institution", "degree", "field"],
    minRole: "EDITOR",
    columns: [
      { name: "institution", label: "Institution" },
      { name: "startDate", label: "Start", format: "month" },
      { name: "endDate", label: "End", format: "month" },
    ],
    fields: [
      { name: "degree", label: "Degree / programme", kind: "text", required: true },
      { name: "field", label: "Field of study", kind: "text" },
      { name: "institution", label: "Institution", kind: "text", required: true },
      { name: "location", label: "Location", kind: "text" },
      { name: "startDate", label: "Start date", kind: "date", required: true },
      { name: "endDate", label: "End / expected date", kind: "date" },
      { name: "isCurrent", label: "Currently studying", kind: "switch" },
      { name: "description", label: "Description", kind: "textarea", rows: 3, span: 2 },
      { name: "visible", label: "Visible on the public site", kind: "switch", span: 2 },
    ],
  },
  certification: {
    key: "certification",
    label: "Certifications",
    singular: "certification",
    description: "Professional certifications with verification links.",
    emptyMessage: "No certifications yet. Add one with its verification URL so visitors can confirm it.",
    titleField: "name",
    softDelete: true,
    visibility: "visible",
    orderable: true,
    searchFields: ["name", "issuer"],
    minRole: "EDITOR",
    columns: [
      { name: "issuer", label: "Issuer" },
      { name: "issuedAt", label: "Issued", format: "month" },
    ],
    fields: [
      { name: "name", label: "Certification", kind: "text", required: true },
      { name: "issuer", label: "Issuer", kind: "text", required: true },
      { name: "issuedAt", label: "Issued", kind: "date" },
      { name: "expiresAt", label: "Expires", kind: "date" },
      { name: "credentialId", label: "Credential ID", kind: "text" },
      { name: "verificationUrl", label: "Verification URL", kind: "url" },
      { name: "mediaId", label: "Certificate file", kind: "media", accept: "any", span: 2 },
      { name: "visible", label: "Visible on the public site", kind: "switch", span: 2 },
    ],
  },
  achievement: {
    key: "achievement",
    label: "Achievements",
    singular: "achievement",
    description: "Awards, recognition and notable milestones.",
    emptyMessage: "No achievements yet.",
    titleField: "title",
    softDelete: true,
    visibility: "visible",
    orderable: true,
    searchFields: ["title", "issuer"],
    minRole: "EDITOR",
    columns: [
      { name: "issuer", label: "Issuer" },
      { name: "date", label: "Date", format: "month" },
    ],
    fields: [
      { name: "title", label: "Title", kind: "text", required: true },
      { name: "issuer", label: "Issuer / context", kind: "text" },
      { name: "date", label: "Date", kind: "date" },
      { name: "url", label: "Link", kind: "url" },
      { name: "description", label: "Description", kind: "textarea", rows: 3, span: 2 },
      { name: "mediaId", label: "Attachment", kind: "media", accept: "any", span: 2 },
      { name: "visible", label: "Visible on the public site", kind: "switch", span: 2 },
    ],
  },
  service: {
    key: "service",
    label: "Services",
    singular: "service",
    description: "What you offer, shown in the Archive channel.",
    emptyMessage: "Describe a service you offer to make it visible to potential clients.",
    titleField: "title",
    softDelete: true,
    visibility: "visible",
    orderable: true,
    searchFields: ["title", "description"],
    minRole: "EDITOR",
    columns: [{ name: "deliverables", label: "Deliverables", format: "tags" }],
    fields: [
      { name: "title", label: "Title", kind: "text", required: true, span: 2 },
      { name: "description", label: "Description", kind: "textarea", rows: 4, required: true, span: 2 },
      { name: "deliverables", label: "Deliverables", kind: "tags", hint: "One per line.", span: 2 },
      { name: "visible", label: "Visible on the public site", kind: "switch", span: 2 },
    ],
  },
  testimonial: {
    key: "testimonial",
    label: "Testimonials",
    singular: "testimonial",
    description: "Only add testimonials you actually received, with permission to publish.",
    emptyMessage: "No testimonials. Add real feedback you have permission to share — the section stays hidden until one is published.",
    titleField: "authorName",
    softDelete: true,
    visibility: "status",
    orderable: true,
    searchFields: ["authorName", "company", "quote"],
    minRole: "EDITOR",
    columns: [
      { name: "company", label: "Company" },
      { name: "status", label: "Status", format: "status" },
    ],
    fields: [
      { name: "authorName", label: "Author", kind: "text", required: true },
      { name: "authorRole", label: "Role", kind: "text" },
      { name: "company", label: "Company", kind: "text" },
      { name: "sourceUrl", label: "Source (e.g. LinkedIn recommendation)", kind: "url" },
      { name: "quote", label: "Quote", kind: "textarea", rows: 5, required: true, span: 2 },
      { name: "avatarId", label: "Avatar", kind: "media", accept: "image", span: 2 },
      { name: "status", label: "Status", kind: "select", options: [{ value: "DRAFT", label: "Draft" }, { value: "PUBLISHED", label: "Published" }], span: 2 },
    ],
  },
  socialLink: {
    key: "socialLink",
    label: "Social links",
    singular: "link",
    description: "Profiles shown in the footer and contact page.",
    emptyMessage: "Add GitHub, LinkedIn or other profiles.",
    titleField: "label",
    softDelete: false,
    visibility: "visible",
    orderable: true,
    searchFields: ["label", "platform", "url"],
    minRole: "EDITOR",
    columns: [
      { name: "platform", label: "Platform" },
      { name: "url", label: "URL" },
    ],
    fields: [
      { name: "label", label: "Label", kind: "text", required: true, placeholder: "GitHub" },
      { name: "platform", label: "Platform key", kind: "text", required: true, placeholder: "github" },
      { name: "url", label: "URL", kind: "url", required: true, span: 2 },
      { name: "visible", label: "Visible", kind: "switch", span: 2 },
    ],
  },
  skillCategory: {
    key: "skillCategory",
    label: "Skill categories",
    singular: "category",
    description: "Bands of the Spectrum (e.g. Frontend, Backend, Databases).",
    emptyMessage: "Create categories such as Frontend, Backend or Infrastructure.",
    titleField: "name",
    softDelete: false,
    visibility: "visible",
    orderable: true,
    searchFields: ["name"],
    minRole: "EDITOR",
    columns: [{ name: "slug", label: "Slug" }],
    fields: [
      { name: "name", label: "Name", kind: "text", required: true },
      { name: "slug", label: "Slug", kind: "text", hint: "Generated from the name when empty." },
      { name: "visible", label: "Visible", kind: "switch", span: 2 },
    ],
  },
  skill: {
    key: "skill",
    label: "Skills & technologies",
    singular: "skill",
    description: "Skills double as the technology catalogue for projects — linking them to projects powers the Spectrum.",
    emptyMessage: "Add the technologies you work with. Link them to projects to show real usage.",
    titleField: "name",
    softDelete: false,
    visibility: "visible",
    orderable: true,
    searchFields: ["name", "context"],
    minRole: "EDITOR",
    columns: [
      { name: "category", label: "Category", format: "relation" },
      { name: "sinceYear", label: "Since" },
    ],
    fields: [
      { name: "name", label: "Name", kind: "text", required: true },
      { name: "categoryId", label: "Category", kind: "relation", relation: "skillCategory" },
      { name: "sinceYear", label: "Using since (year)", kind: "number", min: 1970, max: 2100 },
      { name: "slug", label: "Slug", kind: "text", hint: "Generated from the name when empty." },
      { name: "context", label: "Context", kind: "textarea", rows: 2, hint: "Optional one-liner shown in the Spectrum readout.", span: 2 },
      { name: "visible", label: "Visible in the Spectrum", kind: "switch", span: 2 },
    ],
  },
  projectCategory: {
    key: "projectCategory",
    label: "Project categories",
    singular: "category",
    description: "Used to filter the public projects index.",
    emptyMessage: "Create categories such as Web platform, Mobile app or Open source.",
    titleField: "name",
    softDelete: false,
    visibility: null,
    orderable: true,
    searchFields: ["name"],
    minRole: "EDITOR",
    columns: [{ name: "slug", label: "Slug" }],
    fields: [
      { name: "name", label: "Name", kind: "text", required: true },
      { name: "slug", label: "Slug", kind: "text", hint: "Generated from the name when empty." },
    ],
  },
  navigationItem: {
    key: "navigationItem",
    label: "Navigation",
    singular: "item",
    description: "Channels in the public navigation (Tuner).",
    emptyMessage: "The site is using the standard navigation. Create it here to customise labels and order.",
    titleField: "label",
    softDelete: false,
    visibility: "visible",
    orderable: true,
    searchFields: ["label", "href"],
    minRole: "ADMIN",
    columns: [
      { name: "href", label: "Link" },
      { name: "channel", label: "Channel name" },
    ],
    fields: [
      { name: "label", label: "Label", kind: "text", required: true },
      { name: "href", label: "Link", kind: "text", required: true, placeholder: "/projects or https://…" },
      { name: "channel", label: "Channel name", kind: "text", hint: "Optional poetic name shown beside the label (e.g. Transmissions)." },
      { name: "external", label: "Opens an external site", kind: "switch" },
      { name: "visible", label: "Visible", kind: "switch" },
    ],
  },
};
