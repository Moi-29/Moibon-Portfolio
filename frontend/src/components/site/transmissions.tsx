import * as React from "react";
import { Link } from "@/lib/router";
import { ArrowUpRight, LayoutGrid, AlignJustify } from "lucide-react";
import type { ProjectCard } from "~/services/public.service";
import { ProjectVisual } from "./project-visual";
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

function Card({ project, index, view }: { project: ProjectCard; index: number; view: View }) {
  const live = project.liveUrl ? safeHref(project.liveUrl) : null;
  const list = view === "list";
  return (
    <article id={`project-${project.slug}`} className={cn("group grid overflow-hidden rounded-2xl border border-line-strong bg-gradient-to-b from-surface to-obsidian p-3 transition duration-500 hover:-translate-y-1 hover:border-amber/50 hover:shadow-[0_20px_60px_-20px_rgba(233,166,75,0.35)]", list ? "md:grid-cols-[18rem_1fr]" : "grid-rows-[auto_1fr]")}>
      <Link href={`/projects/${project.slug}`} aria-label={project.title} className="relative block aspect-[16/10] self-start overflow-hidden rounded-xl border border-line bg-graphite">
        <ProjectVisual media={project.cover} slug={project.slug} title={project.title} className="absolute inset-0 size-full transition duration-700 group-hover:scale-105" sizes="(min-width:1024px) 33vw, 100vw" />
      </Link>
      <div className="flex flex-col gap-3 p-4">
        <p className="meta flex flex-wrap gap-3">
          <span className="text-amber">{pad2(index + 1)}</span>
          {project.category && <span>{project.category.name}</span>}
          {project.year && <span>{project.year}</span>}
          <span className={cn("ml-auto", STATE_COLOR[project.state])}>● {STATE_LABEL[project.state]}</span>
        </p>
        <h3 className="display text-2xl text-ivory group-hover:text-amber-soft">{project.title}</h3>
        <p className="line-clamp-3 text-sm text-muted">{project.summary}</p>
        <ul className="flex flex-wrap gap-1.5">
          {project.technologies.slice(0, 5).map((tech) => (
            <li key={tech.slug} className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs text-silver">{tech.name}</li>
          ))}
        </ul>
        <div className="mt-auto flex gap-2 pt-2">
          <Link href={`/projects/${project.slug}`} className="inline-flex items-center gap-1.5 rounded-full bg-ivory px-5 py-2 text-[13px] font-medium text-obsidian hover:bg-amber">
            Case study <ArrowUpRight className="size-3.5" />
          </Link>
          {live && <a href={live} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line-strong px-5 py-2 text-[13px] text-ivory hover:border-amber">Live ↗</a>}
        </div>
      </div>
    </article>
  );
}

export function Transmissions({ projects, offset = 0 }: { projects: ProjectCard[]; offset?: number }) {
  const [view, setView] = React.useState<View>("grid");
  return (
    <div id="project-list">
      <div className="mb-6 ml-auto flex w-fit gap-1 rounded-full border border-line-strong p-1">
        {([["grid", "Gallery", LayoutGrid], ["list", "List", AlignJustify]] as const).map(([key, label, Icon]) => (
          <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={cn("inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs", view === key ? "bg-amber text-obsidian" : "text-muted hover:text-ivory")}>
            <Icon className="size-3.5" aria-hidden /> {label}
          </button>
        ))}
      </div>
      <div className={cn("grid gap-6", view === "grid" && "sm:grid-cols-2 lg:grid-cols-3")}>
        {projects.map((p, i) => <Card key={p.id} project={p} index={offset + i} view={view} />)}
      </div>
    </div>
  );
}
