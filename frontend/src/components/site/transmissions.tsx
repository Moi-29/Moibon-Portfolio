import * as React from "react";
import { Link } from "@/lib/router";
import { AnimatePresence, motion } from "motion/react";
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

/* ── Grid card — equal 2-col ────────────────────────────────────────────────── */
function GridCard({ project, index }: { project: ProjectCard; index: number }) {
  return (
    <Link
      href={`/projects/${project.slug}`}
      className="group relative block aspect-[4/3] overflow-hidden rounded-sm bg-graphite"
      data-cursor="View"
    >
      <ProjectVisual
        media={project.cover}
        slug={project.slug}
        title={project.title}
        className="absolute inset-0 size-full transition-transform duration-700 ease-[var(--ease-signal)] group-hover:scale-105"
        sizes="(min-width:768px) 50vw, 100vw"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-obsidian/95 via-obsidian/40 to-obsidian/10 transition-opacity duration-500 group-hover:opacity-80" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(9,10,13,0.12)_0_1px,transparent_1px_3px)]" />

      <div className="absolute left-0 right-0 top-0 flex items-start justify-between p-5">
        <span className="meta text-amber opacity-80 transition-opacity group-hover:opacity-100">TX-{pad2(index + 1)}</span>
        {project.category && (
          <span className="meta rounded-full border border-line-strong bg-obsidian/60 px-3 py-1 backdrop-blur-sm">
            {project.category.name}
          </span>
        )}
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-5 md:p-7">
        <h3 className="display text-[clamp(1.6rem,2.5vw,2.8rem)] leading-[0.98] text-ivory transition-colors duration-300 group-hover:text-amber-soft">
          {project.title}
        </h3>
        <p className="mt-2 line-clamp-2 max-w-lg translate-y-2 text-sm text-silver/80 opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
          {project.summary}
        </p>
        <div className="mt-4 flex items-center justify-between">
          <span className="meta flex gap-3 text-muted">
            {project.year && <span>{project.year}</span>}
            <span className={project.state === "LIVE" ? "text-success" : undefined}>{STATE_LABEL[project.state]}</span>
          </span>
          <span className="inline-flex size-9 items-center justify-center rounded-full border border-line-strong bg-obsidian/60 text-muted backdrop-blur-sm transition-all duration-300 group-hover:border-amber/60 group-hover:bg-amber group-hover:text-obsidian">
            <ArrowUpRight className="size-4" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

/* ── Grid view — strict 2 columns ───────────────────────────────────────────── */
function GridView({ projects, offset }: { projects: ProjectCard[]; offset: number }) {
  return (
    <motion.div
      key="grid"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="grid gap-3 sm:grid-cols-2"
    >
      {projects.map((p, i) => (
        <GridCard key={p.id} project={p} index={offset + i} />
      ))}
    </motion.div>
  );
}

/* ── Cinematic list row ─────────────────────────────────────────────────────── */
function CinematicRow({ project, index }: { project: ProjectCard; index: number }) {
  const [hovered, setHovered] = React.useState(false);
  const { reduced } = useMotionPreference();

  return (
    <Link
      href={`/projects/${project.slug}`}
      className="group relative flex items-center overflow-hidden border-b border-line py-7 md:py-10"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      data-cursor="View"
    >
      {/* Background image reveal */}
      <AnimatePresence>
        {hovered && !reduced && (
          <motion.div
            className="pointer-events-none absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <ProjectVisual
              media={project.cover}
              slug={project.slug}
              title={project.title}
              className="absolute inset-0 size-full"
              sizes="100vw"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-obsidian/98 via-obsidian/80 to-obsidian/50" />
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(9,10,13,0.1)_0_1px,transparent_1px_3px)]" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Row content */}
      <div className="relative z-10 grid w-full grid-cols-12 items-center gap-4">
        {/* Index */}
        <div className="col-span-1 hidden md:block">
          <span className="meta text-amber transition-opacity duration-300 group-hover:opacity-100 opacity-50">
            {pad2(index + 1)}
          </span>
        </div>

        {/* Title */}
        <div className="col-span-10 md:col-span-6">
          <p className="meta mb-1 text-muted md:hidden">TX-{pad2(index + 1)}</p>
          <h3 className="display text-[clamp(1.8rem,1rem+3vw,3.8rem)] leading-[0.95] text-ivory transition-[color,letter-spacing] duration-500 group-hover:text-amber-soft group-hover:tracking-tight">
            {project.title}
          </h3>
        </div>

        {/* Meta */}
        <div className="col-span-10 flex flex-col gap-1 md:col-span-4 md:items-end md:text-right">
          {project.category && (
            <span className="meta translate-x-0 text-muted transition-all duration-300 group-hover:text-silver">
              {project.category.name}
            </span>
          )}
          <span className="meta flex flex-wrap gap-x-3 gap-y-1 md:justify-end">
            {project.year && <span className="text-muted">{project.year}</span>}
            <span className={cn("transition-colors duration-300", project.state === "LIVE" ? "text-success" : "text-muted")}>
              {STATE_LABEL[project.state]}
            </span>
          </span>
          <p className="mt-1 max-w-xs text-xs text-muted/60 opacity-0 transition-opacity duration-500 group-hover:opacity-100 line-clamp-1">
            {project.summary}
          </p>
        </div>

        {/* Arrow */}
        <div className="col-span-1 hidden md:flex justify-end">
          <span className="inline-flex size-10 items-center justify-center rounded-full border border-line-strong text-muted transition-all duration-300 group-hover:border-amber group-hover:bg-amber group-hover:text-obsidian">
            <ArrowUpRight className="size-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}

/* ── Cinematic list view ────────────────────────────────────────────────────── */
function ListView({ projects, offset }: { projects: ProjectCard[]; offset: number }) {
  return (
    <motion.div
      key="list"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="border-t border-line"
    >
      {projects.map((p, i) => (
        <CinematicRow key={p.id} project={p} index={offset + i} />
      ))}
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
            view === "grid" ? "border-amber/60 bg-amber/10 text-amber" : "border-line-strong text-muted hover:text-ivory",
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
            view === "list" ? "border-amber/60 bg-amber/10 text-amber" : "border-line-strong text-muted hover:text-ivory",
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
