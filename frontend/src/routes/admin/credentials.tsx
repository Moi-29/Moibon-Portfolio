import { useLoaderData } from "react-router";
import { PageHeader } from "@/components/console/layout";
import { LinkTabs } from "@/components/console/link-tabs";
import { loadResource, ResourceSection, type ResourceData } from "@/features/resources/resource-section";
import { RESOURCES } from "@/features/resources/definitions";

export const handle = { title: "Certifications & awards" };

export async function loader({ request }: { request: Request }) {
  const tab = new URL(request.url).searchParams.get("tab") === "achievements" ? "achievements" : "certifications";
  const key = tab === "achievements" ? "achievement" : "certification";
  return { tab, key, data: await loadResource(key, request) };
}

export function CredentialsPage() {
  const { tab, key, data } = useLoaderData() as { tab: "certifications" | "achievements"; key: "certification" | "achievement"; data: ResourceData };
  return (
    <>
      <PageHeader title="Certifications & awards" description="Credentials with verification links, plus awards and recognition. Shown in the Archive channel when visible." />
      <LinkTabs basePath="/admin/credentials" current={tab} tabs={[{ value: "certifications", label: "Certifications" }, { value: "achievements", label: "Achievements" }]} />
      <p className="mb-4 text-sm text-muted">{RESOURCES[key].description}</p>
      <ResourceSection key={key} resource={key} data={data} icon={tab === "achievements" ? "award" : "badge"} />
    </>
  );
}
