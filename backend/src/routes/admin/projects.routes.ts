import { Router } from "express";
import { z } from "zod";
import { adminOf, handle, param } from "../../http/handler";
import { AppError } from "../../errors";
import { hasRole } from "../../auth/session";
import {
  createProject,
  duplicateProject,
  getProjectForEditor,
  listProjects,
  moveProject,
  projectEditorOptions,
  purgeProject,
  restoreProject,
  setProjectFeatured,
  setProjectStatus,
  trashProject,
  updateProject,
  type ProjectListFilter,
} from "../../services/project.service";
import { projectSchema } from "@shared/validation/project";

/** /api/admin/projects */
export const projectsRouter = Router();

projectsRouter.get(
  "/",
  handle(z.object({ q: z.string().max(100).optional(), filter: z.string().optional(), page: z.coerce.number().int().min(1).max(10_000).optional() }), "query", async ({ q, filter: f, page }) => {
    const filter = (["all", "published", "draft", "trash"].includes(f ?? "") ? f : "all") as ProjectListFilter;
    const data = await listProjects({ q, filter, page: page ?? 1 });
    return { ...data, filter };
  }),
);

projectsRouter.get("/options", handle(null, "none", () => projectEditorOptions()));

projectsRouter.get(
  "/:id",
  handle(null, "none", async (_i, req) => {
    const [project, options] = await Promise.all([getProjectForEditor(param(req, "id")), projectEditorOptions()]);
    if (!project) throw new AppError("NOT_FOUND", "Project not found.");
    return { project, options };
  }),
);

const save = z.object({ values: projectSchema });

projectsRouter.post(
  "/",
  handle(save, "body", async ({ values }, req) => {
    const p = await createProject(values, adminOf(req).user.id);
    return { id: p.id, slug: p.slug, status: p.status };
  }),
);

projectsRouter.put(
  "/:id",
  handle(save, "body", async ({ values }, req) => {
    const p = await updateProject(param(req, "id"), values, adminOf(req).user.id);
    return { id: p.id, slug: p.slug, status: p.status };
  }),
);

projectsRouter.post(
  "/:id/status",
  handle(z.object({ status: z.enum(["DRAFT", "PUBLISHED"]) }), "body", async ({ status }, req) => {
    await setProjectStatus(param(req, "id"), status, adminOf(req).user.id);
    return null;
  }),
);

projectsRouter.post(
  "/:id/featured",
  handle(z.object({ featured: z.boolean() }), "body", async ({ featured }, req) => {
    await setProjectFeatured(param(req, "id"), featured, adminOf(req).user.id);
    return null;
  }),
);

projectsRouter.post(
  "/:id/move",
  handle(z.object({ direction: z.enum(["up", "down"]) }), "body", async ({ direction }, req) => {
    await moveProject(param(req, "id"), direction, adminOf(req).user.id);
    return null;
  }),
);

projectsRouter.post(
  "/:id/trash",
  handle(null, "none", async (_i, req) => {
    await trashProject(param(req, "id"), adminOf(req).user.id);
    return null;
  }),
);

projectsRouter.post(
  "/:id/restore",
  handle(null, "none", async (_i, req) => {
    await restoreProject(param(req, "id"), adminOf(req).user.id);
    return null;
  }),
);

projectsRouter.delete(
  "/:id",
  handle(null, "none", async (_i, req) => {
    const admin = adminOf(req);
    if (!hasRole(admin, "ADMIN")) throw new AppError("FORBIDDEN", "You do not have permission to do that.");
    await purgeProject(param(req, "id"), admin.user.id);
    return null;
  }),
);

projectsRouter.post(
  "/:id/duplicate",
  handle(null, "none", async (_i, req) => {
    const p = await duplicateProject(param(req, "id"), adminOf(req).user.id);
    return { id: p.id };
  }),
);
