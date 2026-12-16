import { Link } from "@/lib/router";
import { cn } from "@/lib/utils";

/** Server-rendered tabs that switch via ?tab= (each tab keeps its own search state). */
export function LinkTabs({ basePath, current, tabs }: { basePath: string; current: string; tabs: { value: string; label: string }[] }) {
  return (
    <nav aria-label="Sections" className="mb-5 flex gap-1 border-b border-line">
      {tabs.map((t) => (
        <Link
          key={t.value}
          href={`${basePath}?tab=${t.value}`}
          aria-current={t.value === current ? "page" : undefined}
          className={cn("-mb-px border-b-2 px-3 pb-2.5 pt-1 text-sm transition-colors", t.value === current ? "border-amber text-ivory" : "border-transparent text-muted hover:text-ivory")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
