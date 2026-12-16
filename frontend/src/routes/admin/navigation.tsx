import { useLoaderData } from "react-router";
import { PageHeader, Panel } from "@/components/console/layout";
import { loadResource, ResourceSection, type ResourceData } from "@/features/resources/resource-section";
import { RESOURCES } from "@/features/resources/definitions";
import { StandardNavigationButton } from "@/features/console/standard-navigation";
import { STANDARD_NAVIGATION } from "@/lib/navigation";

export const handle = { title: "Navigation" };

/** ADMIN-only: the API answers 403 for editors, which redirects to the overview (?denied=1). */
export function loader({ request }: { request: Request }) {
  return loadResource("navigationItem", request);
}

export function NavigationPage() {
  const data = useLoaderData() as ResourceData;
  const count = data.navigationCount ?? 0;
  return (
    <>
      <PageHeader title="Navigation" description={RESOURCES.navigationItem.description} />
      {count === 0 && (
        <Panel className="mb-6" title="Using the standard navigation" description="No custom items are saved, so the public site shows the standard channels below.">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <ol className="flex flex-wrap gap-2 text-[13px] text-silver">
              {STANDARD_NAVIGATION.map((n) => (
                <li key={n.href} className="rounded-sm border border-line px-2 py-1">{n.label} <span className="font-mono text-[11px] text-muted">{n.href}</span></li>
              ))}
            </ol>
            <StandardNavigationButton />
          </div>
        </Panel>
      )}
      <ResourceSection resource="navigationItem" data={data} icon="link" />
    </>
  );
}
