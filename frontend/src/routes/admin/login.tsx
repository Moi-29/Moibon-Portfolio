import { redirect, useLoaderData } from "react-router";
import { API_URL } from "@/api/http";
import { LoginForm } from "@/features/auth/forms";

/** Already signed in → straight to the console (as the server page did). */
export async function loginLoader({ request }: { request: Request }) {
  const res = await fetch(`${API_URL}/api/auth/status`, { credentials: "include", signal: request.signal }).catch(() => null);
  const json = (await res?.json().catch(() => null)) as { ok: boolean; data?: { authenticated: boolean } } | null;
  if (json?.ok && json.data?.authenticated) throw redirect("/admin");
  const sp = new URL(request.url).searchParams;
  return { next: sp.get("next") ?? undefined, reset: sp.get("reset") ?? undefined };
}

export function LoginPage() {
  const { next, reset } = useLoaderData() as { next?: string; reset?: string };
  return (
    <>
      <h1 className="text-lg font-semibold text-ivory">Sign in</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Administrators only. Accounts are provisioned by the site owner.</p>
      {reset === "1" && <p role="status" className="mb-4 rounded-sm border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">Password updated. Sign in with your new password.</p>}
      <LoginForm next={next} />
    </>
  );
}
