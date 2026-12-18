import * as React from "react";
import { Link } from "@/lib/router";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { ArrowUpRight, LayoutGrid, AlignJustify } from "lucide-react";
import type { ProjectCard } from "~/services/public.service";
import { ProjectVisual } from "./project-visual";
import { useMotionPreference } from "@/components/motion/motion-preference";
import { pad2, cn } from "@/lib/utils";

const STATE_LABEL: Record<ProjectCard["state"], string> = {
  IN_PROGRESS: "In progress",
  LIVE: "Live",
  MAINTAINED: "Maintained",
  ARCHIVED: "Archived",
  CONCEPT: "Concept",
};

type View = "grid" | "list";

/* ── Grid card ─────────────────────────────────────────────────────────────── */
function GridCard({ project, index }: { project: ProjectCard; index: number }) {
  const featured = index === 0;
  return (
    <Link
      href={`/projects/${project.slug}`}
      className={cn(
        "group relative block overflow-hidden rounded-sm bg-graphite",
        featured ? "md:col-span-2 aspect-[21/9]" : "aspect-[4/3]",
      )}
      data-cursor="View"
    >
      <ProjectVisual
        media={project.cover}
        slug={project.slug}
        title={project.title}
        className="absolute inset-0 size-full transition-transform duration-700 ease-[var(--ease-signal)] group-hover:scale-105"
        sizes={featured ? "(min-width:768px) 100vw, 100vw" : "(min-width:768px) 50vw, 100vw"}
      />
      {/* gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-obsidian/95 via-obsidian/40 to-obsidian/10 transition-opacity duration-500 group-hover:opacity-80" />
      {/* scan-line grain */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(9,10,13,0.12)_0_1px,transparent_1px_3px)]" />

      {/* top bar */}
      <div className="absolute left-0 right-0 top-0 flex items-start justify-between p-5">
        <span className="meta text-amber opacity-80 group-hover:opacity-100 transition-opacity">
          TX-{pad2(index + 1)}
        </span>
        {project.category && (
          <span className="meta rounded-full border border-line-strong bg-obsidian/60 px-3 py-1 backdrop-blur-sm">
            {project.category.name}
          </span>
        )}
      </div>

      {/* bottom content */}
      <div className="absolute bottom-0 left-0 right-0 p-5 md:p-7">
        <h3
          className={cn(
            "display text-ivory leading-[0.98] transition-colors duration-300 group-hover:text-amber-soft",
            featured ? "text-[clamp(2rem,3.5vw,4rem)]" : "text-[clamp(1.6rem,2.5vw,2.8rem)]",
          )}
        >
          {project.title}
        </h3>
        <p className="mt-2 max-w-lg translate-y-2 text-sm text-silver/80 opacity-0 line-clamp-2 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
          {project.summary}
        </p>
        <div className="mt-4 flex items-center justify-between">
          <span className="meta flex gap-3 text-muted">
            {project.year && <span>{project.year}</span>}
            <span className={project.state === "LIVE" ? "text-success" : undefined}>
              {STATE_LABEL[project.state]}
            </span>
          </span>
          <span className="inline-flex size-9 items-center justify-center rounded-full border border-line-strong bg-obsidian/60 text-muted backdrop-blur-sm transition-all duration-300 group-hover:border-amber/60 group-hover:bg-amber group-hover:text-obsidian">
            <ArrowUpRight className="size-4" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

/* ── Grid view ──────────────────────────────────────────────────────────────── */
function GridView({ projects, offset }: { projects: ProjectCard[]; offset: number }) {
  return (
    <motion.div
      key="grid"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="grid gap-3 md:grid-cols-2"
    >
      {projects.map((p, i) => (
        <GridCard key={p.id} project={p} index={offset + i} />
      ))}
    </motion.div>
  );
}

/* ── List view (original TX log, enhanced) ──────────────────────────────────── */
function ListView({
  projects,
  offset,
}: {
  projects: ProjectCard[];
  offset: number;
}) {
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
    return () => { cancelled = true; ctx?.revert(); };
  }, [reduced, projects]);

  const active = hovered !== null ? projects[hovered] : undefined;

  return (
    <motion.div
      key="list"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="relative"
      onPointerMove={(e) => { x.set(e.clientX); y.set(e.clientY); }}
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
              <span data-tx-part className="meta col-span-12 text-amber md:col-span-1">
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
              <ProjectVisual media={p.cover} slug={p.slug} title={p.title} className="col-span-12 aspect-[16/10] rounded-sm md:hidden" sizes="100vw" />
              <ArrowUpRight className="absolute right-0 top-8 hidden size-5 text-muted opacity-0 transition-all group-hover:opacity-100 md:block md:-right-8" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>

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
    </motion.div>
  );
}

/* ── Main export ────────────────────────────────────────────────────────────── */
export function Transmissions({ projects, offset = 0 }: { projects: ProjectCard[]; offset?: number }) {
  const [view, setView] = React.useState<View>("grid");

  return (
    <div>
      {/* View toggle */}
      <div className="mb-8 flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={() => setView("grid")}
          aria-label="Grid view"
          className={cn(
            "inline-flex size-9 items-center justify-center rounded-sm border transition-colors duration-200",
            view === "grid"
              ? "border-amber/60 bg-amber/10 text-amber"
              : "border-line-strong text-muted hover:text-ivory hover:border-line-strong",
          )}
        >
          <LayoutGrid className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => setView("list")}
          aria-label="List view"
          className={cn(
            "inline-flex size-9 items-center justify-center rounded-sm border transition-colors duration-200",
            view === "list"
              ? "border-amber/60 bg-amber/10 text-amber"
              : "border-line-strong text-muted hover:text-ivory hover:border-line-strong",
          )}
        >
          <AlignJustify className="size-4" />
        </button>
      </div>

      <AnimatePresence mode="wait">
        {view === "grid" ? (
          <GridView key="grid" projects={projects} offset={offset} />
        ) : (
          <ListView key="list" projects={projects} offset={offset} />
        )}
      </AnimatePresence>
    </div>
  );
}
