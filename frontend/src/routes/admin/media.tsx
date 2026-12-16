import { useLoaderData, useSearchParams } from "react-router";
import type { listMedia } from "~/services/media.service";
import { load, qs } from "@/api/http";
import { PageHeader, Pagination } from "@/components/console/layout";
import { FilterTabs, SearchBox } from "@/components/console/controls";
import { MediaLibrary } from "@/features/media/media-library";
import type { Jsonify } from "@/lib/jsonify";

export const handle = { title: "Media library" };

type Data = Jsonify<Awaited<ReturnType<typeof listMedia>>> & { kind: "IMAGE" | "DOCUMENT" | null; view: "active" | "trash"; storage: { driver: string; productionReady: boolean }; canPurge: boolean };

export function loader({ request }: { request: Request }) {
  const sp = new URL(request.url).searchParams;
  return load<Data>(`/api/admin/media${qs({ q: sp.get("q"), kind: sp.get("kind"), view: sp.get("view"), page: sp.get("page"), pageSize: 36 })}`, request);
}

export function MediaPage() {
  const data = useLoaderData() as Data;
  const [params] = useSearchParams();
  const sp = { q: params.get("q") ?? undefined };
  const kind = data.kind ?? undefined;
  const view = data.view;
  const page = data.page;
  const storage = data.storage;

  return (
    <>
      <PageHeader title="Media library" description="Images and documents used across the site. Files in use cannot be deleted." />
      {!storage.productionReady && (
        <p className="mb-4 rounded-sm border border-amber/30 bg-amber/10 px-4 py-2.5 text-[13px] text-amber">
          Development storage: files are saved to the server’s local disk. Configure S3-compatible storage (STORAGE_DRIVER=s3) before deploying so uploads persist.
        </p>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox placeholder="Search media" />
        <FilterTabs param="kind" value={kind ?? "all"} options={[{ value: "all", label: "All" }, { value: "IMAGE", label: "Images" }, { value: "DOCUMENT", label: "Documents" }]} />
        <FilterTabs param="view" value={view} options={[{ value: "active", label: "Library" }, { value: "trash", label: "Trash" }]} />
      </div>
      <MediaLibrary
        items={data.rows.map((r) => ({ id: r.id, url: r.url, filename: r.filename, title: r.title, alt: r.alt, kind: r.kind, mimeType: r.mimeType, bytes: r.bytes, width: r.width, height: r.height, createdAt: r.createdAt }))}
        view={view}
        canPurge={data.canPurge}
      />
      <Pagination page={page} pageSize={data.pageSize} total={data.total} params={{ q: sp.q, kind, view }} basePath="/admin/media" />
    </>
  );
}
