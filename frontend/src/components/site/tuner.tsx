
import * as React from "react";
import { Link } from "@/lib/router";
import { usePathname } from "@/lib/router";
import { AnimatePresence, motion } from "motion/react";
import { Dialog as D } from "radix-ui";
import { ArrowUpRight, X } from "lucide-react";
import { cn, pad2 } from "@/lib/utils";
import { sectionIdForHref, type NavItem } from "@/lib/navigation";
import { useMotionPreference } from "@/components/motion/motion-preference";
import { trackEvent } from "./analytics-beacon";

/** Which nav item is "on air": route prefix elsewhere, scroll position on the home page. */
function useActiveChannel(items: NavItem[]) {
  const pathname = usePathname();
  const [homeSection, setHomeSection] = React.useState<string>("top");

  React.useEffect(() => {
    if (pathname !== "/") return;
    const ids = items.map((i) => sectionIdForHref(i.href)).filter((v): v is string => Boolean(v));
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el));
    if (!els.length) return;
    const visible = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
        let best = "top";
        let bestRatio = 0;
        for (const [id, r] of visible) if (r > bestRatio) [best, bestRatio] = [id, r];
        if (bestRatio > 0) setHomeSection(best);
      },
      { threshold: [0, 0.15, 0.35, 0.6], rootMargin: "-20% 0px -35% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname, items]);

  return React.useMemo(() => {
    if (pathname === "/") return items.findIndex((i) => sectionIdForHref(i.href) === homeSection);
    let best = -1;
    let bestLen = 0;
    items.forEach((i, idx) => {
      if (i.external || i.href === "/") return;
      if ((pathname === i.href || pathname.startsWith(`${i.href}/`)) && i.href.length > bestLen) [best, bestLen] = [idx, i.href.length];
    });
    return best;
  }, [pathname, homeSection, items]);
}

function CarrierGlyph({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 48 12" className={cn("h-3 w-8 overflow-visible", active ? "text-amber" : "text-muted")} aria-hidden>
      {active ? (
        <g className="carrier-run">
          <path d="M0 6 Q 6 0 12 6 T 24 6 T 36 6 T 48 6 T 60 6 T 72 6 T 84 6 T 96 6" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </g>
      ) : (
        <path d="M14 6 H 48" stroke="currentColor" strokeWidth="1" />
      )}
    </svg>
  );
}

function navHref(item: NavItem): string {
  if (item.external) return item.href;
  const id = sectionIdForHref(item.href);
  if (!id || id === "top") return "/";
  return `/#${id}`;
}

export function Tuner({ items, wordmark, title }: { items: NavItem[]; wordmark: string; title: string | null }) {
  const active = useActiveChannel(items);
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const { reduced } = useMotionPreference();
  const current = active >= 0 ? items[active] : undefined;

  React.useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      {/* Masthead — all breakpoints */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40">
        {/* Soft scrim so the masthead never collides with content scrolling beneath it. */}
        <div aria-hidden className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-obsidian via-obsidian/75 to-transparent sm:h-32" />
        <div className="shell relative flex items-start justify-between pt-5 sm:pt-7">
          <Link href="/" className="pointer-events-auto group flex flex-col gap-1">
            <span className="display text-xl leading-none text-ivory sm:text-2xl">{wordmark}</span>
            {title && <span className="meta hidden sm:block">{title}</span>}
          </Link>
        </div>
      </header>

      {/* Desktop rail */}
      <nav aria-label="Primary" className="fixed inset-y-0 right-0 z-40 hidden w-[var(--rail-width)] flex-col items-center justify-center border-l border-line bg-obsidian/30 backdrop-blur-[2px] lg:flex">
        <ul className="flex flex-col gap-1">
          {items.map((item, i) => {
            const isActive = i === active;
            const content = (
              <>
                <span className={cn("meta transition-colors", isActive ? "!text-amber" : "group-hover:!text-ivory group-focus-visible:!text-ivory")}>{pad2(i)}</span>
                <CarrierGlyph active={isActive} />
                <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-xs border border-line bg-graphite/95 px-2.5 py-1 text-[13px] text-ivory opacity-0 translate-x-1 transition-all duration-300 ease-[var(--ease-signal)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
                  {item.label}
                  {item.channel && <span className="meta ml-2 !text-[10px]">{item.channel}</span>}
                </span>
              </>
            );
            const className = "group relative flex items-center gap-2 px-3 py-2.5";
            return (
              <li key={item.id}>
                {item.external ? (
                  <a href={item.href} target="_blank" rel="noopener noreferrer" className={className}>
                    {content}
                  </a>
                ) : (
                  <Link href={navHref(item)} className={className} aria-current={isActive ? "page" : undefined} onClick={() => trackEvent("NAV_CLICK", item.label)}>
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        <div className="meta absolute bottom-8 left-1/2 origin-center -translate-x-1/2 -rotate-90 whitespace-nowrap !text-[10px]" aria-hidden>
          {current ? `CH ${pad2(active)} — ${current.channel ?? current.label}` : "Scanning"}
        </div>
      </nav>

      {/* Mobile tuner pill + channel sheet */}
      <D.Root open={open} onOpenChange={setOpen}>
        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center lg:hidden">
          <D.Trigger className="flex items-center gap-3 rounded-full border border-line-strong bg-graphite/85 px-4 py-2.5 shadow-lg shadow-black/40 backdrop-blur-md">
            <span className="sr-only">Open navigation:</span>
            <CarrierGlyph active />
            <span className="text-sm text-ivory">{current?.label ?? "Menu"}</span>
            <span className="meta !text-[10px]">CH {pad2(Math.max(0, active))}</span>
          </D.Trigger>
        </div>
        <AnimatePresence>
          {open && (
            <D.Portal forceMount>
              <D.Overlay asChild forceMount>
                <motion.div className="fixed inset-0 z-50 bg-obsidian/80 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
              </D.Overlay>
              <D.Content asChild forceMount aria-describedby={undefined}>
                <motion.nav
                  aria-label="Primary"
                  className="fixed inset-x-0 bottom-0 z-50 max-h-[88dvh] overflow-y-auto rounded-t-2xl border-t border-line-strong bg-graphite px-6 pb-10 pt-5"
                  initial={reduced ? { opacity: 0 } : { y: "100%" }}
                  animate={reduced ? { opacity: 1 } : { y: 0 }}
                  exit={reduced ? { opacity: 0 } : { y: "100%" }}
                  transition={{ type: "spring", stiffness: 320, damping: 34 }}
                >
                  <div className="mb-6 flex items-center justify-between">
                    <D.Title className="meta">Channels</D.Title>
                    <D.Close className="grid size-10 place-items-center rounded-full border border-line text-ivory" aria-label="Close navigation">
                      <X className="size-4" />
                    </D.Close>
                  </div>
                  <ul className="flex flex-col">
                    {items.map((item, i) => (
                      <li key={item.id} className="border-b border-line last:border-0">
                        <Link
                          href={navHref(item)}
                          target={item.external ? "_blank" : undefined}
                          rel={item.external ? "noopener noreferrer" : undefined}
                          onClick={() => {
                            trackEvent("NAV_CLICK", item.label);
                            setOpen(false);
                          }}
                          aria-current={i === active ? "page" : undefined}
                          className="flex items-baseline justify-between gap-4 py-4"
                        >
                          <span className={cn("display text-4xl", i === active ? "text-amber" : "text-ivory")}>{item.label}</span>
                          <span className="meta flex items-center gap-1">
                            {pad2(i)}
                            {item.external && <ArrowUpRight className="size-3" />}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </motion.nav>
              </D.Content>
            </D.Portal>
          )}
        </AnimatePresence>
      </D.Root>
    </>
  );
}
