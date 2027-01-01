import { useLoaderData } from "react-router";
import { Link } from "@/lib/router";
import { Gallery } from "@/components/site/gallery";
import { ArrowLeft, ArrowUpRight, Code2 } from "lucide-react";
import type { PublicProject } from "~/services/public.service";
import type { PageMeta } from "~/seo";
import { load } from "@/api/http";
import { Meta } from "@/components/site/meta";
import { ProjectVisual } from "@/components/site/project-visual";
import { Blocks } from "@/components/site/blocks";
import { SplitReveal } from "@/components/motion/primitives";
import { pad2, safeHref } from "@/lib/utils";

const STATE_LABEL = { IN_PROGRESS: "In progress", LIVE: "Live", MAINTAINED: "Maintained", ARCHIVED: "Archived", CONCEPT: "Concept" } as const;

type Data = { project: PublicProject; meta: PageMeta };

export function projectLoader({ request, params }: { request: Request; params: { slug?: string } }) {
  const slug = params.slug ?? "";
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) throw new Response("Not found", { status: 404 });
  return load<Data>(`/api/public/projects/${slug}`, request);
}

export function ProjectPage() {
  const { project, meta } = useLoaderData() as Data;
  const live = safeHref(project.liveUrl);
  const repo = safeHref(project.repoUrl);

  const facts = [
    ["Role", project.role],
    ["Client", project.client],
    ["Category", project.category?.name],
    ["Year", project.year],
    ["Status", STATE_LABEL[project.state]],
  ].filter(([, value]) => value);
  const jumps = [
    ...(project.gallery.length ? [{ id: "screenshots", label: "Screenshots" }] : []),
    ...project.sections.map((s) => ({ id: `case-${s.key}`, label: s.label })),
  ];

  return (
    <article id="project-detail" className="pb-[var(--section-pad)] pt-28">
      <Meta meta={meta} />
      <header id="project-overview" className="shell">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link href="/#projects" className="meta inline-flex items-center gap-2 hover:!text-ivory">
            <ArrowLeft className="size-3.5" aria-hidden /> All projects
          </Link>
          <p className="meta"><span className="text-amber">{pad2(project.index)}</span> / {pad2(project.total)}</p>
        </div>
        <div className="grid items-center gap-8 rounded-3xl border border-line-strong bg-gradient-to-br from-surface to-obsidian p-6 md:p-10 lg:grid-cols-2">
          <div>
            <h1 className="display text-balance text-4xl text-ivory md:text-6xl"><SplitReveal text={project.title} /></h1>
            <p className="mt-5 text-lede text-pretty text-silver">{project.summary}</p>
            <ul className="mt-6 flex flex-wrap gap-2">
              {project.technologies.map((t) => (
                <li key={t.slug} className="rounded-full border border-line-strong px-3 py-1 text-xs text-silver">{t.name}</li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              {live && (
                <a href={live} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-amber px-6 py-3 text-sm font-medium text-obsidian hover:bg-amber-soft">
                  Live project <ArrowUpRight className="size-4" />
                </a>
              )}
              {repo && (
                <a href={repo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-line-strong px-6 py-3 text-sm text-ivory hover:border-amber">
                  Repository <Code2 className="size-4" />
                </a>
              )}
            </div>
          </div>
          <ProjectVisual media={project.cover} slug={project.slug} title={project.title} priority className="aspect-[16/10] w-full rounded-2xl border border-line-strong shadow-2xl" sizes="(min-width: 1024px) 45vw, 100vw" />
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          {facts.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-line bg-surface/70 p-4">
              <dt className="meta">{label}</dt>
              <dd className="mt-1 text-sm text-ivory">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      {jumps.length > 1 && (
        <nav id="project-nav" aria-label="On this page" className="sticky top-20 z-30 mt-8">
          <ul className="shell no-scrollbar flex gap-2 overflow-x-auto py-2">
            {jumps.map((j) => (
              <li key={j.id} className="shrink-0">
                <a href={`#${j.id}`} className="block rounded-full border border-line-strong bg-obsidian/90 px-4 py-2 text-xs text-silver backdrop-blur hover:border-amber hover:text-amber">{j.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {project.gallery.length > 0 && <Gallery items={project.gallery} title={project.title} />}

      <div className="shell mt-12 flex flex-col gap-5">
        {project.sections.length === 0 && <p className="text-muted">A detailed case study for this project has not been published yet.</p>}
        {project.sections.map((s, i) => (
          <section key={s.key} id={`case-${s.key}`} aria-labelledby={`cs-${s.key}`} className="grid scroll-mt-36 gap-6 rounded-2xl border border-line bg-surface/60 p-6 md:p-10 lg:grid-cols-[16rem_1fr]">
            <div>
              <p className="display text-4xl text-amber">{pad2(i + 1)}</p>
              <h2 id={`cs-${s.key}`} className="display mt-2 text-2xl text-ivory">{s.label}</h2>
            </div>
            <div className="min-w-0"><Blocks blocks={s.blocks} media={project.media} /></div>
          </section>
        ))}
      </div>

      {project.next && (
        <nav id="next-project" aria-label="Next project" className="shell mt-12">
          <Link href={`/projects/${project.next.slug}`} className="group flex items-center justify-between gap-6 rounded-2xl border border-line-strong p-8 transition hover:border-amber">
            <span>
              <span className="meta block">Next project</span>
              <span className="display mt-2 block text-3xl text-ivory group-hover:text-amber-soft">{project.next.title}</span>
            </span>
            <ArrowUpRight className="size-8 shrink-0 text-amber" aria-hidden />
          </Link>
        </nav>
      )}
    </article>
  );
}
