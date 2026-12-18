import * as React from "react";
import { Link } from "@/lib/router";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, ExternalLink, LayoutGrid, AlignJustify } from "lucide-react";
import type { ProjectCard } from "~/services/public.service";
import { ProjectVisual } from "./project-visual";
import { useMotionPreference } from "@/components/motion/motion-preference";
import { pad2, cn } from "@/lib/utils";
import { safeHref } from "@/lib/utils";

const STATE_LABEL: Record<ProjectCard["state"], string> = {
  IN_PROGRESS: "In progress",
  LIVE: "Live",
  MAINTAINED: "Maintained",
  ARCHIVED: "Archived",
  CONCEPT: "Concept",
};

const STATE_COLOR: Record<ProjectCard["state"], string> = {
  LIVE: "text-success",
  IN_PROGRESS: "text-amber",
  MAINTAINED: "text-info",
  ARCHIVED: "text-muted",
  CONCEPT: "text-muted",
};

type View = "grid" | "list";

/* ══════════════════════════════════════════════════════════════════════════════
   GRID CARD
══════════════════════════════════════════════════════════════════════════════ */
function GridCard({ project, index }: { project: ProjectCard; index: number }) {
  const live = project.liveUrl ? safeHref(project.liveUrl) : null;

  return (
    <article className="group flex flex-col overflow-hidden rounded-md border border-line-strong bg-surface transition-all duration-500 hover:border-amber/30 hover:shadow-[0_0_40px_-8px_rgba(233,166,75,0.15)]">
      {/* ── Image half ── */}
      <div className="relative aspect-[16/10] overflow-hidden bg-graphite">
        <ProjectVisual
          media={project.cover}
          slug={project.slug}
          title={project.title}
          className="absolute inset-0 size-full transition-transform duration-700 ease-[var(--ease-signal)] group-hover:scale-105"
          sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
        />
        {/* scan-line overlay */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(9,10,13,0.08)_0_1px,transparent_1px_3px)]" />
        {/* Number badge */}
        <span className="meta absolute left-4 top-4 rounded-full border border-line-strong bg-obsidian/70 px-3 py-1 text-amber backdrop-blur-sm">
          TX-{pad2(index + 1)}
        </span>
        {/* State badge */}
        <span className={cn("meta absolute right-4 top-4 rounded-full border border-line-strong bg-obsidian/70 px-3 py-1 backdrop-blur-sm", STATE_COLOR[project.state])}>
          {STATE_LABEL[project.state]}
        </span>
        {/* Amber accent line on hover */}
        <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-amber transition-all duration-500 ease-[var(--ease-signal)] group-hover:w-full" />
      </div>

      {/* ── Description half ── */}
      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Category + year */}
        <div className="flex items-center justify-between">
          {project.category && (
            <span className="meta text-muted">{project.category.name}</span>
          )}
          {project.year && <span className="meta text-muted">{project.year}</span>}
        </div>

        {/* Title */}
        <h3 className="display text-[clamp(1.3rem,1.8vw,1.7rem)] leading-[1.05] text-ivory transition-colors duration-300 group-hover:text-amber-soft">
          {project.title}
        </h3>

        {/* Summary */}
        <p className="line-clamp-2 flex-1 text-sm leading-relaxed text-muted">
          {project.summary}
        </p>

        {/* Technologies */}
        {project.technologies.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {project.technologies.slice(0, 4).map((t) => (
              <span key={t.slug} className="meta rounded-xs border border-line-strong px-2 py-0.5 text-muted/80">
                {t.name}
              </span>
            ))}
            {project.technologies.length > 4 && (
              <span className="meta rounded-xs border border-line-strong px-2 py-0.5 text-muted/50">
                +{project.technologies.length - 4}
              </span>
            )}
          </div>
        )}

        {/* Buttons */}
        <div className="flex gap-2 pt-1">
          {live && (
            <a
              href={live}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-sm bg-amber px-4 text-[13px] font-medium text-obsidian transition-colors hover:bg-amber-soft"
            >
              <ExternalLink className="size-3.5" /> Live
            </a>
          )}
          <Link
            href={`/projects/${project.slug}`}
            className={cn(
              "inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-line-strong px-4 text-[13px] text-ivory transition-colors hover:border-amber/50 hover:text-amber-soft",
              live ? "flex-1" : "flex-1",
            )}
          >
            Details <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   GRID VIEW — 3 columns
══════════════════════════════════════════════════════════════════════════════ */
function GridView({ projects, offset }: { projects: ProjectCard[]; offset: number }) {
  return (
    <motion.div
      key="grid"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {projects.map((p, i) => (
        <GridCard key={p.id} project={p} index={offset + i} />
      ))}
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   LIST ROW — horizontal card with full detail
══════════════════════════════════════════════════════════════════════════════ */
function ListRow({ project, index }: { project: ProjectCard; index: number }) {
  const live = project.liveUrl ? safeHref(project.liveUrl) : null;
  const { reduced } = useMotionPreference();

  return (
    <motion.article
      initial={reduced ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: (index % 5) * 0.07 }}
      className="group grid grid-cols-1 overflow-hidden rounded-md border border-line-strong bg-surface transition-all duration-500 hover:border-amber/30 hover:shadow-[0_0_40px_-8px_rgba(233,166,75,0.12)] md:grid-cols-12"
    >
      {/* ── Cover image ── */}
      <div className="relative aspect-[16/9] overflow-hidden bg-graphite md:col-span-4 md:aspect-auto md:min-h-[220px]">
        <ProjectVisual
          media={project.cover}
          slug={project.slug}
          title={project.title}
          className="absolute inset-0 size-full transition-transform duration-700 ease-[var(--ease-signal)] group-hover:scale-105"
          sizes="(min-width:768px) 33vw, 100vw"
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(9,10,13,0.08)_0_1px,transparent_1px_3px)]" />
        {/* Amber accent on hover */}
        <div className="absolute bottom-0 right-0 top-0 w-0 bg-gradient-to-r from-transparent to-amber/20 transition-all duration-500 group-hover:w-full md:bottom-auto md:left-0 md:right-0 md:h-0 md:w-full md:group-hover:h-[2px]" />
      </div>

      {/* ── Detail panel ── */}
      <div className="flex flex-col gap-4 p-5 md:col-span-8 md:p-7">
        {/* Top row: number + meta */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="meta text-amber">TX-{pad2(index + 1)}</span>
            {project.category && (
              <span className="meta rounded-full border border-line-strong px-3 py-0.5 text-muted">
                {project.category.name}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {project.year && <span className="meta text-muted">{project.year}</span>}
            <span className={cn("meta rounded-full border border-line-strong px-3 py-0.5", STATE_COLOR[project.state])}>
              {STATE_LABEL[project.state]}
            </span>
          </div>
        </div>

        {/* Title */}
        <h3 className="display text-[clamp(1.5rem,2.2vw,2.4rem)] leading-[1.0] text-ivory transition-colors duration-300 group-hover:text-amber-soft">
          {project.title}
        </h3>

        {/* Role */}
        {project.role && (
          <p className="meta text-muted">{project.role}</p>
        )}

        {/* Summary */}
        <p className="line-clamp-2 max-w-2xl text-sm leading-relaxed text-silver/70">
          {project.summary}
        </p>

        {/* Technologies */}
        {project.technologies.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {project.technologies.slice(0, 6).map((t) => (
              <span key={t.slug} className="meta rounded-xs border border-line-strong px-2.5 py-1 text-muted/80 transition-colors group-hover:border-amber/20 group-hover:text-silver">
                {t.name}
              </span>
            ))}
            {project.technologies.length > 6 && (
              <span className="meta rounded-xs border border-line-strong px-2.5 py-1 text-muted/50">
                +{project.technologies.length - 6}
              </span>
            )}
          </div>
        )}

        {/* Buttons */}
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {live && (
            <a
              href={live}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-sm bg-amber px-5 text-[13px] font-medium text-obsidian transition-colors hover:bg-amber-soft"
            >
              <ExternalLink className="size-3.5" /> Live preview
            </a>
          )}
          <Link
            href={`/projects/${project.slug}`}
            className="inline-flex h-9 items-center gap-2 rounded-sm border border-line-strong px-5 text-[13px] text-ivory transition-colors hover:border-amber/50 hover:text-amber-soft"
          >
            View details <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   LIST VIEW
══════════════════════════════════════════════════════════════════════════════ */
function ListView({ projects, offset }: { projects: ProjectCard[]; offset: number }) {
  return (
    <motion.div
      key="list"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-4"
    >
      {projects.map((p, i) => (
        <ListRow key={p.id} project={p} index={offset + i} />
      ))}
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   MAIN EXPORT
══════════════════════════════════════════════════════════════════════════════ */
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
