import * as React from "react";
import { cn } from "@/lib/utils";

/* ── Badge / Skeleton ───────────────────────────────── */
export function Badge({ tone = "neutral", className, ...props }: React.ComponentProps<"span"> & { tone?: "neutral" | "amber" | "success" | "danger" | "info" }) {
  const tones = {
    neutral: "border-line-strong text-silver",
    amber: "border-amber/40 bg-amber/10 text-amber",
    success: "border-success/35 bg-success/10 text-success",
    danger: "border-danger/35 bg-danger/10 text-danger",
    info: "border-info/35 bg-info/10 text-info",
  };
  return <span className={cn("inline-flex h-5 items-center gap-1 rounded-xs border px-1.5 font-mono text-[10.5px] uppercase tracking-wider", tones[tone], className)} {...props} />;
}

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("animate-pulse rounded-sm bg-ivory/[0.06]", className)} aria-hidden {...props} />;
}
