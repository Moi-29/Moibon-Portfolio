import * as React from "react";
import { Outlet } from "react-router";
import { applyMeta } from "@/components/site/meta";

export function AuthLayout() {
  React.useEffect(() => applyMeta({ title: "Console", robots: "noindex, nofollow" }));
  return (
    <main className="relative grid min-h-[100dvh] place-items-center bg-obsidian px-4 py-16">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_40%_at_50%_0%,rgba(185,190,199,0.08),transparent_70%)]" />
      <div className="relative w-full max-w-sm">
        <p className="meta mb-8 text-center">The Signal Atelier · Console</p>
        <div className="rounded-md border border-line-strong bg-graphite/90 p-7 shadow-2xl shadow-black/50"><Outlet /></div>
      </div>
    </main>
  );
}
