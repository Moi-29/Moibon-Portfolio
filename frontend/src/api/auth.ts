import type { ActionResult } from "@shared/result";
import { request } from "./http";

async function navigate(to: string) {
  const { router } = await import("@/router");
  await router.navigate(to, { replace: true });
}

/** Signs in; on success navigates to the requested console page (as the former server redirect did). */
export async function loginAction(input: { email: string; password: string; next?: string }): Promise<ActionResult<undefined>> {
  const res = await request<{ user: unknown }>("POST", "/api/auth/login", { email: input.email, password: input.password });
  if (!res.ok) return res;
  const next = input.next && input.next.startsWith("/admin") && !input.next.startsWith("//") ? input.next : "/admin";
  await navigate(next);
  return { ok: true, data: undefined };
}

export async function logoutAction() {
  await request("POST", "/api/auth/logout", {});
  await navigate("/admin/login");
}

export function requestPasswordResetAction(input: { email: string }) {
  return request<{ message: string }>("POST", "/api/auth/forgot-password", input);
}

export function resetPasswordAction(input: { email: string; token: string; password: string }) {
  return request<undefined>("POST", "/api/auth/reset-password", input);
}

export function changePasswordAction(input: { currentPassword: string; newPassword: string }) {
  return request<undefined>("POST", "/api/auth/change-password", input);
}
