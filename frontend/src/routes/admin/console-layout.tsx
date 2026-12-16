import * as React from "react";
import { Outlet, useLoaderData, useLocation, useMatches, useNavigation } from "react-router";
import { load } from "@/api/http";
import { applyMeta } from "@/components/site/meta";
import { ConsoleShell } from "@/features/console/shell";
import ConsoleLoading from "./loading";

export type ShellData = {
  user: { id: string; email: string; name: string; role: "ADMIN" | "EDITOR" };
  sessionId: string;
  counts: { inbox: number; notifications: number };
};

/** Every console navigation re-validates the session on the server (401 → sign-in, with ?next=). */
export function consoleLayoutLoader({ request }: { request: Request }) {
  return load<ShellData>("/api/admin/shell", request);
}

const readCollapsed = () => document.cookie.split("; ").some((c) => c === "console_sidebar=collapsed");

export function ConsoleLayout() {
  const { user, counts } = useLoaderData() as ShellData;
  const [initialCollapsed] = React.useState(readCollapsed);
  const navigation = useNavigation();
  const location = useLocation();
  const matches = useMatches();

  // Title template "%s · Console" (previously the console layout's metadata).
  const title = [...matches].reverse().map((m) => (m.handle as { title?: string } | undefined)?.title).find(Boolean);
  React.useEffect(() => {
    applyMeta({ title: title ? `${title} · Console` : "Console", robots: "noindex, nofollow" });
  }, [title]);

  // The loading skeleton appears when moving to another console page (as loading.tsx did).
  const changingPage = navigation.state === "loading" && navigation.location.pathname !== location.pathname && navigation.location.pathname.startsWith("/admin");

  return (
    <ConsoleShell user={user} counts={counts} initialCollapsed={initialCollapsed}>
      {changingPage ? <ConsoleLoading /> : <Outlet />}
    </ConsoleShell>
  );
}
