import type { SearchHit } from "@shared/result";
import { qs, request } from "./http";

export type { SearchHit };

export function consoleSearch(input: { q: string }) {
  return request<SearchHit[]>("GET", `/api/admin/search${qs({ q: input.q })}`);
}

export function listNotifications(_input: Record<string, never>) {
  return request<{ id: string; title: string; body: string | null; href: string | null; read: boolean; createdAt: string }[]>("GET", "/api/admin/notifications");
}

export function markNotificationsRead(input: { ids?: string[] }) {
  return request<undefined>("POST", "/api/admin/notifications/read", input);
}
