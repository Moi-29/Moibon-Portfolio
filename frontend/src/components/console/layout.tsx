import * as React from "react";
import { Link } from "@/lib/router";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions, className }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-ivory">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, description, actions, children, className, bodyClassName, id }: { title?: string; description?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string; bodyClassName?: string; id?: string }) {
  return (
    <section id={id} className={cn("rounded-md border border-line bg-graphite/50", className)}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5">
          <div>
            {title && <h2 className="text-sm font-semibold text-ivory">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon: Icon, title, message, action, className }: { icon: LucideIcon; title: string; message: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-line-strong px-6 py-14 text-center", className)}>
      <span className="grid size-10 place-items-center rounded-full border border-line-strong bg-surface text-muted">
        <Icon className="size-4.5" aria-hidden />
      </span>
      <h3 className="text-sm font-semibold text-ivory">{title}</h3>
      <p className="max-w-sm text-sm text-muted">{message}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Server-side pagination links that preserve other query parameters. */
export function Pagination({ page, pageSize, total, params, basePath }: { page: number; pageSize: number; total: number; params: Record<string, string | undefined>; basePath: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries({ ...params, page: String(p) }).filter((e): e is [string, string] => Boolean(e[1])));
    return `${basePath}?${sp.toString()}`;
  };
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-[13px] text-muted">
      <span>
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-1">
        {page > 1 ? (
          <Link href={href(page - 1)} className="inline-flex h-8 items-center gap-1 rounded-sm border border-line-strong px-2.5 hover:text-ivory" aria-label="Previous page">
            <ChevronLeft className="size-4" /> Prev
          </Link>
        ) : null}
        <span className="px-2 font-mono text-xs">
          {page} / {pages}
        </span>
        {page < pages ? (
          <Link href={href(page + 1)} className="inline-flex h-8 items-center gap-1 rounded-sm border border-line-strong px-2.5 hover:text-ivory" aria-label="Next page">
            Next <ChevronRight className="size-4" />
          </Link>
        ) : null}
      </div>
    </nav>
  );
}

export function StatCard({ label, value, hint, href }: { label: string; value: React.ReactNode; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-ivory">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="rounded-md border border-line bg-graphite/50 p-4 transition-colors hover:border-line-strong">
      {body}
    </Link>
  ) : (
    <div className="rounded-md border border-line bg-graphite/50 p-4">{body}</div>
  );
}

export const tableClass = {
  wrap: "overflow-x-auto rounded-md border border-line",
  table: "w-full min-w-[640px] text-left text-[13px]",
  thead: "border-b border-line bg-graphite/70 text-xs text-muted",
  th: "px-4 py-2.5 font-medium",
  tr: "border-b border-line last:border-0 hover:bg-ivory/[0.02]",
  td: "px-4 py-3 align-middle text-silver",
};
