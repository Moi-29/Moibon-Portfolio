
import * as React from "react";
import { Link } from "@/lib/router";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import type { ProjectCard } from "~/services/public.service";
import { ProjectVisual } from "./project-visual";
import { useMotionPreference } from "@/components/motion/motion-preference";
import { pad2 } from "@/lib/utils";

const STATE_LABEL: Record<ProjectCard["state"], string> = {
  IN_PROGRESS: "In progress",
  LIVE: "Live",
  MAINTAINED: "Maintained",
  ARCHIVED: "Archived",
  CONCEPT: "Concept",
};

/**
 * The project index as a broadcast log: numbered TX rows with an editorial title,
 * metadata and a cursor-led preview plate on desktop. On touch screens every row
 * shows its own visual inline. Rows stagger in with GSAP as they scroll into view.
 */
export function Transmissions({ projects, offset = 0 }: { projects: ProjectCard[]; offset?: number }) {
  const { customCursor, reduced } = useMotionPreference();
  const listRef = React.useRef<HTMLOListElement>(null);
  const [hovered, setHovered] = React.useState<number | null>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 26 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 26 });

  React.useEffect(() => {
    if (reduced || !listRef.current) return;
    let ctx: { revert: () => void } | undefined;
    let cancelled = false;
    import("@/lib/gsap").then(({ gsap }) => {
      if (cancelled || !listRef.current) return;
      ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>("[data-tx-row]").forEach((row) => {
          gsap.fromTo(
            row.querySelectorAll("[data-tx-part]"),
            { yPercent: 40, opacity: 0 },
            { yPercent: 0, opacity: 1, duration: 1, ease: "expo.out", stagger: 0.06, scrollTrigger: { trigger: row, start: "top 88%", once: true } },
          );
          gsap.fromTo(row.querySelector("[data-tx-rule]"), { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: row, start: "top 92%", once: true } });
        });
      }, listRef);
    });
    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, [reduced, projects]);

  const active = hovered !== null ? projects[hovered] : undefined;

  return (
    <div
      className="relative"
      onPointerMove={(e) => {
        x.set(e.clientX);
        y.set(e.clientY);
      }}
    >
      <ol ref={listRef} className="border-t border-line" onPointerLeave={() => setHovered(null)}>
        {projects.map((p, i) => (
          <li key={p.id} data-tx-row className="relative">
            <span data-tx-rule aria-hidden className="absolute inset-x-0 bottom-0 h-px origin-left bg-line-strong" />
            <Link
              href={`/projects/${p.slug}`}
              className="group grid grid-cols-12 items-baseline gap-x-4 gap-y-4 py-8 md:py-10"
              onPointerEnter={() => setHovered(i)}
              onFocus={() => setHovered(i)}
              data-cursor="View"
            >
              <span data-tx-part className="meta col-span-12 md:col-span-1">
                TX-{pad2(offset + i + 1)}
              </span>
              <span className="col-span-12 overflow-hidden md:col-span-7">
                <span data-tx-part className="display block text-[clamp(2.1rem,1.2rem+3.4vw,4.75rem)] leading-[0.98] text-ivory transition-[color,transform] duration-500 ease-[var(--ease-signal)] group-hover:translate-x-2 group-hover:text-amber-soft">
                  {p.title}
                </span>
              </span>
              <span data-tx-part className="col-span-12 flex flex-col gap-2 md:col-span-4 md:items-end md:text-right">
                <span className="max-w-sm text-sm text-muted">{p.summary}</span>
                <span className="meta flex flex-wrap gap-x-3 gap-y-1 md:justify-end">
                  {p.category && <span>{p.category.name}</span>}
                  {p.year && <span>{p.year}</span>}
                  <span className={p.state === "LIVE" ? "text-success" : undefined}>{STATE_LABEL[p.state]}</span>
                </span>
              </span>
              {/* Touch / small screens: inline visual */}
              <ProjectVisual media={p.cover} slug={p.slug} title={p.title} className="col-span-12 aspect-[16/10] rounded-sm md:hidden" sizes="100vw" />
              <ArrowUpRight className="absolute right-0 top-8 hidden size-5 text-muted opacity-0 transition-all group-hover:opacity-100 md:block md:-right-8" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>

      {/* Desktop: cursor-led preview plate */}
      {customCursor && (
        <motion.div aria-hidden className="pointer-events-none fixed left-0 top-0 z-30 hidden md:block" style={{ x, y }}>
          <AnimatePresence>
            {active && (
              <motion.div
                key={active.id}
                className="-translate-x-1/2 -translate-y-[115%]"
                initial={{ opacity: 0, scale: 0.92, rotate: -2 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}
              >
                <ProjectVisual media={active.cover} slug={active.slug} title={active.title} className="aspect-[4/3] w-[22rem] rounded-sm shadow-2xl shadow-black/60 ring-1 ring-line-strong" sizes="352px" />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
