import { describe, expect, it } from "vitest";
import { db } from "~/db";
import { projectSchema } from "@shared/validation/project";
import { createProject, duplicateProject, moveProject, purgeProject, restoreProject, setProjectStatus, trashProject, updateProject } from "~/services/project.service";
import { createResource } from "~/services/resource.service";
import { getHomeProjects, getProjectBySlug, getPublishedProjects, getSkillSpectrum } from "~/services/public.service";
import { makeUser, projectInput } from "../support/factories";

const parse = (o: Record<string, unknown>) => projectSchema.parse(projectInput(o));

describe("projects", () => {
  it("drafts are never exposed publicly; publishing makes them visible", async () => {
    const u = await makeUser();
    const p = await createProject(parse({}), u.id);
    expect(p.slug).toBe("atlas-platform");
    expect(await getPublishedProjects()).toHaveLength(0);
    expect(await getProjectBySlug(p.slug)).toBeNull();

    await setProjectStatus(p.id, "PUBLISHED", u.id);
    expect((await getPublishedProjects()).map((x) => x.slug)).toEqual(["atlas-platform"]);
    expect((await getProjectBySlug("atlas-platform"))?.title).toBe("Atlas Platform");

    await setProjectStatus(p.id, "DRAFT", u.id);
    expect(await getProjectBySlug("atlas-platform")).toBeNull();
  });

  it("generates unique slugs", async () => {
    const u = await makeUser();
    const a = await createProject(parse({}), u.id);
    const b = await createProject(parse({}), u.id);
    expect([a.slug, b.slug]).toEqual(["atlas-platform", "atlas-platform-2"]);
  });

  it("writes technologies and relations transactionally; invalid references persist nothing", async () => {
    const u = await makeUser();
    const skill = await createResource("skill", { name: "PostgreSQL", visible: true }, u.id);
    await expect(createProject(parse({ technologyIds: [skill.id, "missing-id"] }), u.id)).rejects.toThrow(/no longer exists/);
    expect(await db.project.count()).toBe(0);

    const p = await createProject(parse({ technologyIds: [skill.id], status: "PUBLISHED" }), u.id);
    expect(await db.projectTechnology.count({ where: { projectId: p.id } })).toBe(1);
    const spectrum = await getSkillSpectrum();
    expect(spectrum[0]?.skills[0]).toMatchObject({ name: "PostgreSQL", projectCount: 1 });

    await updateProject(p.id, parse({ technologyIds: [], status: "PUBLISHED", title: "Atlas 2" }), u.id);
    expect(await db.projectTechnology.count({ where: { projectId: p.id } })).toBe(0);
    expect((await db.project.findUnique({ where: { id: p.id } }))?.slug).toBe("atlas-platform"); // slug is stable unless edited
  });

  it("trash hides, restore returns as draft, purge requires the trash", async () => {
    const u = await makeUser();
    const p = await createProject(parse({ status: "PUBLISHED" }), u.id);
    await expect(purgeProject(p.id, u.id)).rejects.toThrow(/trash/);
    await trashProject(p.id, u.id);
    expect(await getPublishedProjects()).toHaveLength(0);
    await restoreProject(p.id, u.id);
    expect((await db.project.findUnique({ where: { id: p.id } }))?.status).toBe("DRAFT");
    await trashProject(p.id, u.id);
    await purgeProject(p.id, u.id);
    expect(await db.project.count()).toBe(0);
  });

  it("orders, features and duplicates", async () => {
    const u = await makeUser();
    const a = await createProject(parse({ title: "Alpha", status: "PUBLISHED" }), u.id);
    const b = await createProject(parse({ title: "Beta", status: "PUBLISHED", featured: true }), u.id);
    expect((await getHomeProjects()).projects[0]?.title).toBe("Beta");
    await moveProject(b.id, "up", u.id);
    expect((await getPublishedProjects()).map((x) => x.title)).toEqual(["Beta", "Alpha"]);
    const copy = await duplicateProject(a.id, u.id);
    expect(copy.status).toBe("DRAFT");
    expect(copy.slug).toBe("alpha-copy");
  });
});
