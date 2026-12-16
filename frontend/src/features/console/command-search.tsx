
import * as React from "react";
import { useRouter } from "@/lib/router";
import { Dialog as D } from "radix-ui";
import { CornerDownLeft, Loader2, Search } from "lucide-react";
import { consoleSearch, type SearchHit } from "@/api/console";
import { CONSOLE_NAV } from "./nav";
import { cn } from "@/lib/utils";

/** ⌘K / Ctrl K palette: jump to any console section, or search content server-side. */
export function CommandSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [hits, setHits] = React.useState<SearchHit[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [active, setActive] = React.useState(0);

  const pages: SearchHit[] = React.useMemo(
    () =>
      CONSOLE_NAV.flatMap((g) => g.items.map((i) => ({ group: "Go to", title: i.label, href: i.href }))).filter((p) => !q || p.title.toLowerCase().includes(q.toLowerCase())),
    [q],
  );

  React.useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    setLoading(true);
    const t = window.setTimeout(async () => {
      const res = await consoleSearch({ q });
      setHits(res.ok ? res.data : []);
      setLoading(false);
    }, 220);
    return () => window.clearTimeout(t);
  }, [q]);

  React.useEffect(() => {
    if (!open) {
      setQ("");
      setActive(0);
    }
  }, [open]);

  const results = [...pages.slice(0, q ? 5 : 8), ...hits];
  const go = (hit: SearchHit | undefined) => {
    if (!hit) return;
    onOpenChange(false);
    router.push(hit.href);
  };

  let lastGroup = "";
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-[2px]" />
        <D.Content className="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-md border border-line-strong bg-graphite shadow-2xl shadow-black/60" aria-describedby={undefined}>
          <D.Title className="sr-only">Search the console</D.Title>
          <div className="flex items-center gap-3 border-b border-line px-4">
            {loading ? <Loader2 className="size-4 animate-spin text-muted" /> : <Search className="size-4 text-muted" />}
            <input
              autoFocus
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(results.length - 1, a + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(0, a - 1));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  go(results[active]);
                }
              }}
              placeholder="Search projects, messages, media… or jump to a section"
              className="h-12 flex-1 bg-transparent text-sm text-ivory outline-none placeholder:text-muted/70"
              role="combobox"
              aria-expanded
              aria-controls="command-results"
              aria-activedescendant={results[active] ? `cmd-${active}` : undefined}
            />
          </div>
          <ul id="command-results" role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
            {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">{loading ? "Searching…" : "No matches."}</li>}
            {results.map((r, i) => {
              const header = r.group !== lastGroup ? r.group : null;
              lastGroup = r.group;
              return (
                <React.Fragment key={`${r.href}-${i}`}>
                  {header && <li role="presentation" className="px-2.5 pb-1 pt-2.5 text-[11px] font-medium uppercase tracking-wider text-muted">{header}</li>}
                  <li
                    id={`cmd-${i}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(r)}
                    className={cn("flex cursor-pointer items-center gap-3 rounded-sm px-2.5 py-2 text-sm", i === active ? "bg-ivory/[0.07] text-ivory" : "text-silver")}
                  >
                    <span className="truncate">{r.title}</span>
                    {r.subtitle && <span className="truncate text-xs text-muted">{r.subtitle}</span>}
                    {i === active && <CornerDownLeft className="ml-auto size-3.5 text-muted" aria-hidden />}
                  </li>
                </React.Fragment>
              );
            })}
          </ul>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
