
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "@/lib/router";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Debounced search box that syncs to ?q= (server does the filtering). */
export function SearchBox({ placeholder = "Search…", className }: { placeholder?: string; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = React.useState(params.get("q") ?? "");
  const first = React.useRef(true);

  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      const sp = new URLSearchParams(params.toString());
      if (value) sp.set("q", value);
      else sp.delete("q");
      sp.delete("page");
      router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
    }, 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-8 w-full rounded-sm border border-line-strong bg-obsidian/60 pl-8 pr-7 text-[13px] text-ivory placeholder:text-muted/70 focus-visible:border-amber/70 focus-visible:outline-none sm:w-64"
      />
      {value && (
        <button type="button" onClick={() => setValue("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ivory" aria-label="Clear search">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/** Segmented filter that syncs to a query parameter. */
export function FilterTabs({ param, options, value }: { param: string; options: { value: string; label: string; count?: number }[]; value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <div role="tablist" aria-label="Filter" className="inline-flex rounded-sm border border-line-strong bg-obsidian/60 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          onClick={() => {
            const sp = new URLSearchParams(params.toString());
            sp.set(param, o.value);
            sp.delete("page");
            router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
          }}
          className={cn("flex h-7 items-center gap-1.5 rounded-[3px] px-2.5 text-xs transition-colors", o.value === value ? "bg-surface-2 text-ivory" : "text-muted hover:text-ivory")}
        >
          {o.label}
          {o.count !== undefined && <span className="font-mono text-[10px] text-muted">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * Unsaved-change protection: warns on tab close/reload and on in-app link
 * navigation while a form is dirty.
 */
export function useUnsavedGuard(dirty: boolean) {
  React.useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      if (new URL(a.href, location.href).pathname === location.pathname) return;
      if (!window.confirm("You have unsaved changes. Leave without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);
}
