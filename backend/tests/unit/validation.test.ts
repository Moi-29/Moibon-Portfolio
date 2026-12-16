import { describe, expect, it } from "vitest";
import { contactSchema } from "@shared/validation/contact";
import { projectSchema } from "@shared/validation/project";
import { profileSchema, seoSettingsSchema } from "@shared/validation/site";
import { resourceSchemas } from "@shared/resources";

const emptyCase = { overview: [], problem: [], objectives: [], architecture: [], decisions: [], implementation: [], features: [], challenges: [], outcomes: [] };
const project = { title: "Atlas", summary: "A dependable platform for things.", status: "DRAFT", state: "LIVE", featured: false, year: "", technologyIds: [], gallery: [], noIndex: false, ...emptyCase };

describe("validation schemas", () => {
  it("contact: requires a meaningful message and an empty honeypot", () => {
    const ok = contactSchema.safeParse({ name: "Ada", email: "ADA@Example.com", subject: "Hello", message: "I would like to talk about a project.", startedAt: 1 });
    expect(ok.success && ok.data.email).toBe("ada@example.com");
    expect(contactSchema.safeParse({ name: "Ada", email: "x", subject: "Hi", message: "short", startedAt: 1 }).success).toBe(false);
    expect(contactSchema.safeParse({ name: "Ada", email: "a@b.co", subject: "Hello", message: "A long enough message body here.", website: "spam", startedAt: 1 }).success).toBe(false);
  });

  it("project: normalises optional fields and rejects non-http links", () => {
    const r = projectSchema.safeParse({ ...project, liveUrl: "", role: "" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.liveUrl).toBeNull();
      expect(r.data.year).toBeNull();
    }
    expect(projectSchema.safeParse({ ...project, liveUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(projectSchema.safeParse({ ...project, slug: "Bad Slug" }).success).toBe(false);
  });

  it("profile: CTA label and link must come together", () => {
    const base = { fullName: "Ada Lovelace", title: "Engineer", bio: [], interests: [], showEmail: true, showPhone: false, availability: "AVAILABLE" };
    expect(profileSchema.safeParse({ ...base, primaryCtaLabel: "Go" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, primaryCtaLabel: "Go", primaryCtaHref: "/projects" }).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, showPhone: true }).success).toBe(false);
  });

  it("seo: title template must contain %s", () => {
    expect(seoSettingsSchema.safeParse({ titleTemplate: "Static", defaultTitle: "Site", allowIndexing: true }).success).toBe(false);
  });

  it("experience: end date cannot precede start date", () => {
    const r = resourceSchemas.experience.safeParse({ organization: "A", position: "B", employmentType: "FULL_TIME", startDate: "2024-05-01", endDate: "2023-01-01", isCurrent: false });
    expect(r.success).toBe(false);
  });
});
