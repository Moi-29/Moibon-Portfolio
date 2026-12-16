import { load, qs } from "@/api/http";
import { ResourceManager, type ResourceIcon, type ResourceRow } from "@/components/console/resource-manager";
import type { ResourceKey } from "./definitions";

export type ResourceData = {
  rows: ResourceRow[];
  total: number;
  view: "active" | "trash";
  relations: Record<string, { value: string; label: string }[]>;
  previews: Record<string, { url: string; filename: string; kind: "IMAGE" | "DOCUMENT" }>;
  canPurge: boolean;
  navigationCount?: number;
};

/** Loader helper: rows with server-side search / trash filtering, relation options and media previews. */
export function loadResource(key: ResourceKey, request: Request) {
  const sp = new URL(request.url).searchParams;
  return load<ResourceData>(`/api/admin/resources/${key}${qs({ q: sp.get("q"), view: sp.get("view") })}`, request);
}

/** Renders the shared manager for one resource (previously a server wrapper). */
export function ResourceSection({ resource, data, icon, compact }: { resource: ResourceKey; data: ResourceData; icon: ResourceIcon; compact?: boolean }) {
  return (
    <ResourceManager
      resource={resource}
      rows={data.rows}
      total={data.total}
      view={data.view}
      relationOptions={data.relations}
      mediaPreviews={data.previews}
      icon={icon}
      canPurge={data.canPurge}
      compact={compact}
    />
  );
}
