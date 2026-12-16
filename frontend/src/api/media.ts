import { qs, request } from "./http";

type Id = { id: string };
type PickerRow = { id: string; url: string; filename: string; alt: string | null; kind: "IMAGE" | "DOCUMENT"; width: number | null; height: number | null; mimeType: string };

export async function listMediaAction(input: { q?: string; kind?: "IMAGE" | "DOCUMENT"; page?: number }) {
  const res = await request<{ rows: (PickerRow & Record<string, unknown>)[]; total: number; page: number; pageSize: number }>("GET", `/api/admin/media${qs({ ...input, pageSize: 24 })}`);
  if (!res.ok) return res;
  return { ok: true as const, data: { ...res.data, rows: res.data.rows.map((r) => ({ id: r.id, url: r.url, filename: r.filename, alt: r.alt, kind: r.kind, width: r.width, height: r.height, mimeType: r.mimeType })) } };
}
export function updateMediaAction(input: Id & { filename: string; title?: string; alt?: string }) {
  const { id, ...data } = input;
  return request<undefined>("PATCH", `/api/admin/media/${encodeURIComponent(id)}`, data);
}
export function mediaUsageAction(input: Id) {
  return request<{ total: number; places: string[] }>("GET", `/api/admin/media/${encodeURIComponent(input.id)}/usage`);
}
export function trashMediaAction(input: Id) {
  return request<undefined>("POST", `/api/admin/media/${encodeURIComponent(input.id)}/trash`, {});
}
export function restoreMediaAction(input: Id) {
  return request<undefined>("POST", `/api/admin/media/${encodeURIComponent(input.id)}/restore`, {});
}
export function purgeMediaAction(input: Id) {
  return request<undefined>("DELETE", `/api/admin/media/${encodeURIComponent(input.id)}`);
}
export function findOrphansAction(_input: Record<string, never>) {
  return request<{ id: string; filename: string; bytes: number }[]>("GET", "/api/admin/media/orphans");
}
export function trashOrphansAction(_input: Record<string, never>) {
  return request<{ count: number }>("POST", "/api/admin/media/orphans/trash", {});
}
