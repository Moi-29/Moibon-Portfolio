import { request } from "./http";

export function revokeSessionAction(input: { id: string }) {
  return request<{ self: boolean }>("POST", `/api/admin/sessions/${encodeURIComponent(input.id)}/revoke`, {});
}
