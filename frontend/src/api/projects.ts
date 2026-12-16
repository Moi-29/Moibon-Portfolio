import type { ProjectInput } from "@shared/validation/project";
import { request } from "./http";

type Id = { id: string };
const base = (id: string) => `/api/admin/projects/${encodeURIComponent(id)}`;

export function saveProject(input: { id?: string; values: ProjectInput }) {
  return input.id
    ? request<{ id: string; slug: string; status: "DRAFT" | "PUBLISHED" }>("PUT", base(input.id), { values: input.values })
    : request<{ id: string; slug: string; status: "DRAFT" | "PUBLISHED" }>("POST", "/api/admin/projects", { values: input.values });
}
export function setProjectStatusAction(input: Id & { status: "DRAFT" | "PUBLISHED" }) {
  return request<undefined>("POST", `${base(input.id)}/status`, { status: input.status });
}
export function setProjectFeaturedAction(input: Id & { featured: boolean }) {
  return request<undefined>("POST", `${base(input.id)}/featured`, { featured: input.featured });
}
export function moveProjectAction(input: Id & { direction: "up" | "down" }) {
  return request<undefined>("POST", `${base(input.id)}/move`, { direction: input.direction });
}
export function trashProjectAction(input: Id) {
  return request<undefined>("POST", `${base(input.id)}/trash`, {});
}
export function restoreProjectAction(input: Id) {
  return request<undefined>("POST", `${base(input.id)}/restore`, {});
}
export function purgeProjectAction(input: Id) {
  return request<undefined>("DELETE", base(input.id));
}
export function duplicateProjectAction(input: Id) {
  return request<{ id: string }>("POST", `${base(input.id)}/duplicate`, {});
}
