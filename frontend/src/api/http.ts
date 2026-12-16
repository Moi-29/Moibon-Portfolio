import { redirect } from "react-router";
import type { ActionResult } from "@shared/result";

/**
 * Base URL of the Express API. Empty means "same origin" (the Vite dev server and
 * `vite preview` proxy /api and /media to the backend). In production set
 * VITE_API_URL=https://api.example.com.
 */
export const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * Calls the API and returns its `ActionResult` envelope — the same contract the
 * former server actions returned, so calling components are unchanged.
 * Network failures reject (as server-action calls did).
 */
export async function request<T = undefined>(method: Method, path: string, body?: unknown): Promise<ActionResult<T>> {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    credentials: "include",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as ActionResult<T> | null;
  if (json && typeof json.ok === "boolean") return json;
  return { ok: false, error: { code: res.status === 401 ? "UNAUTHORIZED" : "INTERNAL", message: "Something went wrong on our side. The error has been logged." } };
}

export function qs(params: Record<string, string | number | boolean | null | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/**
 * For route loaders: returns the data or throws the response React Router should
 * handle — sign-in redirect, role redirect, 404 boundary, or error boundary.
 */
export async function load<T>(path: string, request?: Request): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { credentials: "include", signal: request?.signal });
  const json = (await res.json().catch(() => null)) as ActionResult<T> | null;
  if (res.ok && json?.ok) return json.data;
  if (res.status === 401 && path.startsWith("/api/admin")) {
    const here = request ? new URL(request.url).pathname : "/admin";
    throw redirect(here === "/admin" ? "/admin/login" : `/admin/login?next=${encodeURIComponent(here)}`);
  }
  if (res.status === 403 && path.startsWith("/api/admin")) throw redirect("/admin?denied=1");
  if (res.status === 404) throw new Response("Not found", { status: 404 });
  throw new Response(json && !json.ok ? json.error.message : "Error", { status: res.status || 500 });
}

/** Resolves a media URL returned by the API against the API origin when it is relative. */
export function apiUrl(path: string) {
  return path.startsWith("/") ? `${API_URL}${path}` : path;
}
