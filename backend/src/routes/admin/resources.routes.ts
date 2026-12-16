import { Router, type Request } from "express";
import { z } from "zod";
import { adminOf, handle, param } from "../../http/handler";
import { AppError } from "../../errors";
import { hasRole } from "../../auth/session";
import { db } from "../../db";
import { storage } from "../../storage";
import {
  createResource,
  createStandardNavigation,
  deleteResource,
  listResource,
  moveResource,
  relationOptions,
  restoreResource,
  setResourceVisibility,
  updateResource,
} from "../../services/resource.service";
import { RESOURCES, type ResourceKey } from "@shared/resources";
import { STANDARD_NAVIGATION } from "@shared/navigation";

/** /api/admin/resources/:key — one CRUD implementation for every simple content entity. */
export const resourcesRouter = Router();

const KEYS = Object.keys(RESOURCES) as ResourceKey[];

/** Validates the key and enforces the resource's own minimum role (e.g. navigation is ADMIN-only). */
function resourceOf(req: Request): ResourceKey {
  const key = param(req, "key") as ResourceKey;
  if (!KEYS.includes(key)) throw new AppError("NOT_FOUND", "Unknown resource.");
  if (!hasRole(adminOf(req), RESOURCES[key].minRole)) throw new AppError("FORBIDDEN", "You do not have permission to do that.");
  return key;
}

type MediaRef = { id: string; filename: string; key: string; mimeType: string } | null | undefined;

/** Rows (server-side search / trash filtering) + relation options + media previews. */
resourcesRouter.get(
  "/:key",
  handle(z.object({ q: z.string().max(100).optional(), view: z.string().optional() }), "query", async ({ q, view: v }, req) => {
    const key = resourceOf(req);
    const def = RESOURCES[key];
    const view = v === "trash" && def.softDelete ? "trash" : "active";
    const { rows, total } = await listResource(key, { q, view, pageSize: 100 });
    const relations: Record<string, { value: string; label: string }[]> = {};
    for (const f of def.fields) if (f.kind === "relation") relations[f.relation] = await relationOptions(f.relation);
    const previews: Record<string, { url: string; filename: string; kind: "IMAGE" | "DOCUMENT" }> = {};
    for (const r of rows) {
      for (const rel of ["media", "avatar"] as const) {
        const m = r[rel] as MediaRef;
        if (m) previews[m.id] = { url: storage().publicUrl(m.key), filename: m.filename, kind: m.mimeType.startsWith("image/") ? "IMAGE" : "DOCUMENT" };
      }
    }
    const extra = key === "navigationItem" ? { navigationCount: await db.navigationItem.count() } : {};
    return { rows, total, view, relations, previews, canPurge: adminOf(req).user.role === "ADMIN", ...extra };
  }),
);

const valuesSchema = z.object({ values: z.record(z.unknown()) });

resourcesRouter.post(
  "/:key",
  handle(valuesSchema, "body", async ({ values }, req) => {
    const row = await createResource(resourceOf(req), values, adminOf(req).user.id);
    return { id: row.id };
  }),
);

resourcesRouter.put(
  "/:key/:id",
  handle(valuesSchema, "body", async ({ values }, req) => {
    const row = await updateResource(resourceOf(req), param(req, "id"), values, adminOf(req).user.id);
    return { id: row.id };
  }),
);

resourcesRouter.post(
  "/:key/:id/visibility",
  handle(z.object({ visible: z.boolean() }), "body", async ({ visible }, req) => {
    await setResourceVisibility(resourceOf(req), param(req, "id"), visible, adminOf(req).user.id);
    return null;
  }),
);

resourcesRouter.post(
  "/:key/:id/move",
  handle(z.object({ direction: z.enum(["up", "down"]) }), "body", async ({ direction }, req) => {
    await moveResource(resourceOf(req), param(req, "id"), direction, adminOf(req).user.id);
    return null;
  }),
);

resourcesRouter.delete(
  "/:key/:id",
  handle(z.object({ permanent: z.enum(["true", "false"]).optional() }), "query", async ({ permanent }, req) => {
    const key = resourceOf(req);
    const isPermanent = permanent === "true";
    if (isPermanent && RESOURCES[key].softDelete && !hasRole(adminOf(req), "ADMIN")) throw new AppError("FORBIDDEN", "You do not have permission to do that.");
    await deleteResource(key, param(req, "id"), adminOf(req).user.id, { permanent: isPermanent });
    return null;
  }),
);

resourcesRouter.post(
  "/:key/:id/restore",
  handle(null, "none", async (_i, req) => {
    await restoreResource(resourceOf(req), param(req, "id"), adminOf(req).user.id);
    return null;
  }),
);

/** Writes the standard navigation set (ADMIN). Mounted at /api/admin/navigation/standard. */
export const navigationRouter = Router();
navigationRouter.post(
  "/standard",
  handle(null, "none", async (_i, req) => {
    const admin = adminOf(req);
    if (!hasRole(admin, "ADMIN")) throw new AppError("FORBIDDEN", "You do not have permission to do that.");
    await createStandardNavigation(admin.user.id, STANDARD_NAVIGATION);
    return null;
  }),
);
