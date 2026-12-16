import { request } from "./http";

type Id = { id: string };

export function setMessageStatusAction(input: Id & { status: "NEW" | "READ" | "ARCHIVED" }) {
  return request<undefined>("POST", `/api/admin/inbox/${encodeURIComponent(input.id)}/status`, { status: input.status });
}
export function trashMessageAction(input: Id) {
  return request<undefined>("POST", `/api/admin/inbox/${encodeURIComponent(input.id)}/trash`, {});
}
export function restoreMessageAction(input: Id) {
  return request<undefined>("POST", `/api/admin/inbox/${encodeURIComponent(input.id)}/restore`, {});
}
export function purgeMessageAction(input: Id) {
  return request<undefined>("DELETE", `/api/admin/inbox/${encodeURIComponent(input.id)}`);
}
