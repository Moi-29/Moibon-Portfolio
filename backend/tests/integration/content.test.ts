import { describe, expect, it } from "vitest";
import { db } from "~/db";
import { createResource, deleteResource, listResource, moveResource, restoreResource, setResourceVisibility, updateResource } from "~/services/resource.service";
import { savePageSection, saveProfile, saveSiteSettings } from "~/services/site.service";
import { getArchive, getExperience, getPageContent, getProfile, getSiteChrome } from "~/services/public.service";
import { profileSchema } from "@shared/validation/site";
import { makeUser } from "../support/factories";

describe("content management", () => {
  it("experience CRUD, visibility, ordering and soft delete", async () => {
    const u = await makeUser();
    const a = await createResource("experience", { organization: "Org A", position: "Engineer", employmentType: "FULL_TIME", startDate: "2023-01-01", endDate: "2024-01-01", visible: true }, u.id);
    const b = await createResource("experience", { organization: "Org B", position: "Lead", employmentType: "CONTRACT", startDate: "2024-02-01", isCurrent: true, endDate: "2025-01-01", visible: true }, u.id);
    expect((await db.experience.findUnique({ where: { id: b.id } }))?.endDate).toBeNull(); // current role clears end date
    expect((await getExperience()).map((e) => e.organization)).toEqual(["Org A", "Org B"]);

    await moveResource("experience", b.id, "up", u.id);
    expect((await getExperience()).map((e) => e.organization)).toEqual(["Org B", "Org A"]);

    await setResourceVisibility("experience", a.id, false, u.id);
    expect((await getExperience()).map((e) => e.organization)).toEqual(["Org B"]);

    await deleteResource("experience", b.id, u.id, { permanent: false });
    expect(await getExperience()).toHaveLength(0);
    expect((await listResource("experience", { view: "trash" })).total).toBe(1);
    await restoreResource("experience", b.id, u.id);
    expect(await getExperience()).toHaveLength(1);

    await expect(deleteResource("experience", a.id, u.id, { permanent: true })).rejects.toThrow(/trash/);
    await updateResource("experience", a.id, { organization: "Org A2", position: "Engineer", employmentType: "FULL_TIME", startDate: "2023-01-01", visible: true }, u.id);
    expect((await db.experience.findUnique({ where: { id: a.id } }))?.organization).toBe("Org A2");
  });

  it("validates resource input on the server", async () => {
    const u = await makeUser();
    await expect(createResource("socialLink", { platform: "x", label: "X", url: "javascript:alert(1)" }, u.id)).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("skill slugs are unique and generated", async () => {
    const u = await makeUser();
    const a = await createResource("skill", { name: "Node.js", visible: true }, u.id);
    const b = await createResource("skill", { name: "Node JS", visible: true }, u.id);
    expect([a.slug, b.slug]).toEqual(["node-js", "node-js-2"]);
  });

  it("testimonials appear only when published", async () => {
    const u = await makeUser();
    const t = await createResource("testimonial", { authorName: "R. Client", quote: "Delivered exactly what we needed.", status: "DRAFT" }, u.id);
    expect((await getArchive()).testimonials).toHaveLength(0);
    await setResourceVisibility("testimonial", t.id, true, u.id);
    expect((await getArchive()).testimonials).toHaveLength(1);
  });

  it("profile, settings and page sections drive public content", async () => {
    const u = await makeUser();
    expect(await getProfile()).toBeNull();
    await saveProfile(profileSchema.parse({ fullName: "Ada Lovelace", title: "Engineer", bio: [], interests: ["Maths"], showEmail: false, email: "ada@example.com", showPhone: false, availability: "SELECTIVE" }), u.id);
    expect((await getProfile())?.fullName).toBe("Ada Lovelace");
    expect((await getSiteChrome()).profile?.email).toBeNull(); // hidden unless showEmail

    await saveSiteSettings({ siteName: "Atelier", introEnabled: false, backgroundMode: "CALM", customCursor: false, smoothScroll: false, contactEnabled: false, contactIntro: null, footerStatement: "Fin.", copyrightName: null, showArchive: true, maintenanceMode: false }, u.id);
    expect((await getSiteChrome()).settings).toMatchObject({ backgroundMode: "CALM", contactEnabled: false, footerStatement: "Fin." });

    expect((await getPageContent("home")).sections.projects?.heading).toBe("Selected work"); // registry default
    await savePageSection({ pageKey: "home", sectionKey: "projects", eyebrow: "Transmissions", heading: "Recent work", body: null, ctaLabel: null, ctaHref: null, visible: false }, u.id);
    const page = await getPageContent("home");
    expect(page.sections.projects).toMatchObject({ heading: "Recent work", visible: false });
    await expect(savePageSection({ pageKey: "home", sectionKey: "nope", eyebrow: null, heading: null, body: null, ctaLabel: null, ctaHref: null, visible: true }, u.id)).rejects.toThrow(/Unknown section/);
  });
});
