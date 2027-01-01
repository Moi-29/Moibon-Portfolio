import { useLoaderData } from "react-router";
import { Link } from "@/lib/router";
import type { ProjectCard, getPageContent, getProjectCategories } from "~/services/public.service";
import type { PageMeta } from "~/seo";
import { load, qs } from "@/api/http";
import { Meta } from "@/components/site/meta";
import { ChannelHeader, EmptyChannel } from "@/components/site/channel";
import { Transmissions } from "@/components/site/transmissions";
import { cn } from "@/lib/utils";

type Data = {
  page: Awaited<ReturnType<typeof getPageContent>>;
  projects: ProjectCard[];
  categories: Awaited<ReturnType<typeof getProjectCategories>>;
  category: string | null;
  meta: PageMeta;
};

export function projectsLoader({ request }: { request: Request }) {
  const category = new URL(request.url).searchParams.get("category") ?? undefined;
  return load<Data>(`/api/public/projects${qs({ category })}`, request);
}

export function ProjectsPage() {
  const { page, projects, categories, category, meta } = useLoaderData() as Data;
  const slug = category ?? undefined;
  const intro = page.sections.intro!;

  return (
    <section id="projects" className="shell pb-[var(--section-pad)] pt-40">
      <Meta meta={meta} />
      <ChannelHeader as="h1" index={2} section={intro} className="mb-14" />
      {categories.length > 1 && (
        <nav aria-label="Filter by category" className="mb-10 flex flex-wrap gap-2">
          {[{ name: "All", slug: undefined as string | undefined, count: undefined as number | undefined }, ...categories].map((c) => {
            const active = c.slug === slug;
            return (
              <Link
                key={c.slug ?? "all"}
                href={c.slug ? `/projects?category=${c.slug}` : "/projects"}
                aria-current={active ? "page" : undefined}
                scroll={false}
                className={cn("rounded-full border px-4 py-1.5 text-sm transition-colors", active ? "border-amber bg-amber/10 text-amber" : "border-line-strong text-silver hover:border-ivory/40 hover:text-ivory")}
              >
                {c.name}
                {c.count !== undefined && <span className="meta ml-2 !text-[10px]">{c.count}</span>}
              </Link>
            );
          })}
        </nav>
      )}
      {projects.length ? (
        <Transmissions projects={projects} />
      ) : (
        <EmptyChannel title="No transmissions yet." message={slug ? "Nothing has been published in this category yet." : "Projects will appear here as soon as they are published."} />
      )}
    </section>
  );
}
