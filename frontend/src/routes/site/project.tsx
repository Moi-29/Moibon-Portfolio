import { useLoaderData } from "react-router";
import { Link } from "@/lib/router";
import Image from "@/components/ui/image";
import { ArrowLeft, ArrowUpRight, Code2 } from "lucide-react";
import type { PublicProject } from "~/services/public.service";
import type { PageMeta } from "~/seo";
import { load } from "@/api/http";
import { Meta } from "@/components/site/meta";
import { ProjectVisual } from "@/components/site/project-visual";
import { Blocks } from "@/components/site/blocks";
import { Reveal, SplitReveal } from "@/components/motion/primitives";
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

  return (
    <article className="pb-[var(--section-pad)]">
      <Meta meta={meta} />
      <header className="shell pt-36">
        <div className="mb-12 flex flex-wrap items-center justify-between gap-4">
          <Link href="/projects" className="meta inline-flex items-center gap-2 hover:!text-ivory">
            <ArrowLeft className="size-3.5" aria-hidden /> Transmissions
          </Link>
          <p className="meta">
            <span className="text-amber">TX-{pad2(project.index)}</span> / {pad2(project.total)}
          </p>
        </div>
        <p className="meta mb-6 flex flex-wrap gap-x-4 gap-y-1">
          {project.category && <span>{project.category.name}</span>}
          {project.year && <span>{project.year}</span>}
          <span className={project.state === "LIVE" ? "text-success" : undefined}>{STATE_LABEL[project.state]}</span>
        </p>
        <h1 className="display max-w-6xl text-balance text-display text-ivory">
          <SplitReveal text={project.title} />
        </h1>
        <Reveal delay={0.2}>
          <p className="mt-8 max-w-3xl text-lede text-pretty text-silver">{project.summary}</p>
        </Reveal>
      </header>

      <Reveal className="shell mt-16" y={40}>
        <ProjectVisual media={project.cover} slug={project.slug} title={project.title} priority className="aspect-[16/9] w-full rounded-sm border border-line" sizes="(min-width: 1280px) 90vw, 100vw" />
      </Reveal>

      <div className="shell mt-20 grid gap-16 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <dl className="flex flex-col gap-6 lg:sticky lg:top-28">
            <p className="meta !text-ivory">Signal sheet</p>
            {project.role && (
              <div>
                <dt className="meta mb-1">Role</dt>
                <dd className="text-silver">{project.role}</dd>
              </div>
            )}
            {project.client && (
              <div>
                <dt className="meta mb-1">Client</dt>
                <dd className="text-silver">{project.client}</dd>
              </div>
            )}
            {project.technologies.length > 0 && (
              <div>
                <dt className="meta mb-2">Technologies</dt>
                <dd>
                  <ul className="flex flex-wrap gap-1.5">
                    {project.technologies.map((t) => (
                      <li key={t.slug} className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs text-silver">
                        {t.name}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
            {(live || repo) && (
              <div className="flex flex-col gap-2 pt-2">
                {live && (
                  <a href={live} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-between gap-2 rounded-full bg-amber px-5 py-2.5 text-sm font-medium text-obsidian hover:bg-amber-soft" data-cursor="Visit">
                    Live project <ArrowUpRight className="size-4" />
                  </a>
                )}
                {repo && (
                  <a href={repo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-between gap-2 rounded-full border border-line-strong px-5 py-2.5 text-sm text-ivory hover:border-ivory/50">
                    Repository <Code2 className="size-4" />
                  </a>
                )}
              </div>
            )}
          </dl>
        </aside>

        <div className="flex flex-col gap-20 lg:col-span-8 lg:col-start-5">
          {project.sections.length === 0 && <p className="text-muted">A detailed case study for this project has not been published yet.</p>}
          {project.sections.map((s, i) => (
            <section key={s.key} aria-labelledby={`cs-${s.key}`}>
              <p className="meta mb-3">
                <span className="text-amber">{pad2(i + 1)}</span> — {s.label}
              </p>
              <h2 id={`cs-${s.key}`} className="sr-only">
                {s.label}
              </h2>
              <Blocks blocks={s.blocks} media={project.media} />
            </section>
          ))}
        </div>
      </div>

      {project.gallery.length > 0 && (
        <section aria-label="Gallery" className="shell mt-28">
          <p className="meta mb-8">Captures</p>
          <div className="grid gap-6 md:grid-cols-2">
            {project.gallery.map((g, i) => (
              <Reveal key={g.media.id} delay={(i % 2) * 0.08} className={i % 3 === 0 ? "md:col-span-2" : undefined}>
                <figure>
                  <Image src={g.media.url} alt={g.media.alt || g.caption || project.title} width={g.media.width ?? 1600} height={g.media.height ?? 1000} sizes={i % 3 === 0 ? "90vw" : "(min-width: 768px) 45vw, 100vw"} className="h-auto w-full rounded-sm border border-line" />
                  {g.caption && <figcaption className="meta mt-3">{g.caption}</figcaption>}
                </figure>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {project.next && (
        <nav aria-label="Next project" className="shell mt-32 border-t border-line pt-12">
          <Link href={`/projects/${project.next.slug}`} className="group flex flex-col gap-3" data-cursor="Next">
            <span className="meta">Next transmission</span>
            <span className="display flex items-center gap-4 text-headline text-ivory transition-colors group-hover:text-amber-soft">
              {project.next.title}
              <ArrowUpRight className="size-10 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" aria-hidden />
            </span>
          </Link>
        </nav>
      )}
    </article>
  );
}
