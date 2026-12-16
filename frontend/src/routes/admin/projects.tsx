import { useLoaderData, useRouteLoaderData, useSearchParams } from "react-router";
import { Link } from "@/lib/router";
import Image from "@/components/ui/image";
import { FolderKanban, Plus } from "lucide-react";
import type { listProjects, ProjectListFilter } from "~/services/project.service";
import { load, qs } from "@/api/http";
import { EmptyState, PageHeader, Pagination, tableClass } from "@/components/console/layout";
import { FilterTabs, SearchBox } from "@/components/console/controls";
import { LinkTabs } from "@/components/console/link-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProjectRowActions } from "@/features/projects/row-actions";
import { loadResource, ResourceSection, type ResourceData } from "@/features/resources/resource-section";
import type { ShellData } from "./console-layout";
import type { Jsonify } from "@/lib/jsonify";
import { formatRelative } from "@/lib/utils";

export const handle = { title: "Projects" };

type SP = { q?: string; filter?: string; page?: string; tab?: string; view?: string };
type ListData = Jsonify<Awaited<ReturnType<typeof listProjects>>> & { filter: ProjectListFilter };
type Loaded = { list: ListData; categories: ResourceData };

export async function loader({ request }: { request: Request }) {
  const sp = new URL(request.url).searchParams;
  if (sp.get("tab") === "categories") return { categories: await loadResource("projectCategory", request) };
  return { list: await load<ListData>(`/api/admin/projects${qs({ q: sp.get("q"), filter: sp.get("filter"), page: sp.get("page") })}`, request) };
}

export function ProjectsPage() {
  const loaded = useLoaderData() as Loaded;
  const shell = useRouteLoaderData("console") as ShellData;
  const [params] = useSearchParams();
  const sp = Object.fromEntries(params) as SP;
  const tab = sp.tab === "categories" ? "categories" : "projects";
  const tabs = <LinkTabs basePath="/admin/projects" current={tab} tabs={[{ value: "projects", label: "Projects" }, { value: "categories", label: "Categories" }]} />;

  if (tab === "categories") {
    return (
      <>
        <PageHeader title="Projects" description="Project categories filter the public projects index." />
        {tabs}
        <ResourceSection resource="projectCategory" data={loaded.categories} icon="shapes" />
      </>
    );
  }

  const data = loaded.list;
  const filter = data.filter;
  const page = data.page;

  return (
    <>
      <PageHeader
        title="Projects"
        description="Case studies shown in the Transmissions channel. Drafts are never visible publicly."
        actions={
          <Button variant="primary" size="sm" asChild>
            <Link href="/admin/projects/new">
              <Plus /> New project
            </Link>
          </Button>
        }
      />
      {tabs}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox placeholder="Search projects" />
        <FilterTabs
          param="filter"
          value={filter}
          options={[
            { value: "all", label: "All", count: data.counts.published + data.counts.draft },
            { value: "published", label: "Published", count: data.counts.published },
            { value: "draft", label: "Drafts", count: data.counts.draft },
            { value: "trash", label: "Trash" },
          ]}
        />
      </div>

      {data.rows.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={filter === "trash" ? "Trash is empty" : sp.q ? "No matching projects" : "No projects yet"}
          message={filter === "trash" ? "Projects you delete appear here and can be restored." : sp.q ? "Try a different search term." : "Create your first case study. Save it as a draft, then publish when it is ready."}
          action={
            filter !== "trash" && !sp.q && (
              <Button variant="primary" size="sm" asChild>
                <Link href="/admin/projects/new">
                  <Plus /> Create project
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <div className={tableClass.wrap}>
          <table className={tableClass.table}>
            <thead className={tableClass.thead}>
              <tr>
                <th className={tableClass.th}>Project</th>
                <th className={tableClass.th}>Status</th>
                <th className={`${tableClass.th} hidden md:table-cell`}>Category</th>
                <th className={`${tableClass.th} hidden md:table-cell`}>Views</th>
                <th className={`${tableClass.th} hidden lg:table-cell`}>Updated</th>
                <th className={`${tableClass.th} w-12`}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((p, i) => (
                <tr key={p.id} className={tableClass.tr}>
                  <td className={tableClass.td}>
                    <div className="flex items-center gap-3">
                      <span className="relative size-10 shrink-0 overflow-hidden rounded-xs border border-line bg-surface">
                        {p.coverUrl && <Image src={p.coverUrl} alt="" fill sizes="40px" className="object-cover" />}
                      </span>
                      <div className="min-w-0">
                        {filter === "trash" ? (
                          <span className="font-medium text-ivory">{p.title}</span>
                        ) : (
                          <Link href={`/admin/projects/${p.id}`} className="font-medium text-ivory hover:text-amber">
                            {p.title}
                          </Link>
                        )}
                        <p className="truncate font-mono text-[11px] text-muted">/projects/{p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className={tableClass.td}>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={p.status === "PUBLISHED" ? "success" : "neutral"}>{p.status === "PUBLISHED" ? "Published" : "Draft"}</Badge>
                      {p.featured && <Badge tone="amber">Featured</Badge>}
                    </div>
                  </td>
                  <td className={`${tableClass.td} hidden md:table-cell`}>{p.category?.name ?? <span className="text-muted">—</span>}</td>
                  <td className={`${tableClass.td} hidden tabular-nums md:table-cell`}>{p.views}</td>
                  <td className={`${tableClass.td} hidden lg:table-cell`}>{formatRelative(p.updatedAt)}</td>
                  <td className={tableClass.td}>
                    <ProjectRowActions
                      project={{ id: p.id, title: p.title, slug: p.slug, status: p.status, featured: p.featured }}
                      trash={filter === "trash"}
                      canPurge={shell.user.role === "ADMIN"}
                      first={i === 0 && page === 1}
                      last={i === data.rows.length - 1 && page * data.pageSize >= data.total}
                      orderable={filter === "all" && !sp.q}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={data.pageSize} total={data.total} params={{ q: sp.q, filter }} basePath="/admin/projects" />
    </>
  );
}
