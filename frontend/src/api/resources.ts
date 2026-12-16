import type { ResourceKey } from "@shared/resources";
import { qs, request } from "./http";

const base = (key: ResourceKey, id?: string) => `/api/admin/resources/${key}${id ? `/${encodeURIComponent(id)}` : ""}`;

export function saveResource(input: { key: ResourceKey; id?: string; values: Record<string, unknown> }) {
  return input.id ? request<{ id: string }>("PUT", base(input.key, input.id), { values: input.values }) : request<{ id: string }>("POST", base(input.key), { values: input.values });
}
export function toggleResourceVisibility(input: { key: ResourceKey; id: string; visible: boolean }) {
  return request<undefined>("POST", `${base(input.key, input.id)}/visibility`, { visible: input.visible });
}
export function reorderResource(input: { key: ResourceKey; id: string; direction: "up" | "down" }) {
  return request<undefined>("POST", `${base(input.key, input.id)}/move`, { direction: input.direction });
}
export function removeResource(input: { key: ResourceKey; id: string; permanent?: boolean }) {
  return request<undefined>("DELETE", `${base(input.key, input.id)}${qs({ permanent: input.permanent ? "true" : undefined })}`);
}
export function restoreResourceAction(input: { key: ResourceKey; id: string }) {
  return request<undefined>("POST", `${base(input.key, input.id)}/restore`, {});
}
export function createStandardNavigationAction(_input: Record<string, never>) {
  return request<undefined>("POST", "/api/admin/navigation/standard", {});
}
