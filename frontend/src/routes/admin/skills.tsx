import { useLoaderData } from "react-router";
import { PageHeader } from "@/components/console/layout";
import { LinkTabs } from "@/components/console/link-tabs";
import { loadResource, ResourceSection, type ResourceData } from "@/features/resources/resource-section";
import { RESOURCES } from "@/features/resources/definitions";

export const handle = { title: "Skills" };

export async function loader({ request }: { request: Request }) {
  const tab = new URL(request.url).searchParams.get("tab") === "categories" ? "categories" : "skills";
  const key = tab === "categories" ? "skillCategory" : "skill";
  return { tab, key, data: await loadResource(key, request) };
}

export function SkillsAdminPage() {
  const { tab, key, data } = useLoaderData() as { tab: "skills" | "categories"; key: "skill" | "skillCategory"; data: ResourceData };
  return (
    <>
      <PageHeader title="Skills" description="The Spectrum shows each visible skill grouped by category. Line height comes from the number of published projects linked to the skill." />
      <LinkTabs basePath="/admin/skills" current={tab} tabs={[{ value: "skills", label: "Skills & technologies" }, { value: "categories", label: "Categories" }]} />
      <p className="mb-4 text-sm text-muted">{RESOURCES[key].description}</p>
      <ResourceSection key={key} resource={key} data={data} icon={tab === "categories" ? "layers" : "sparkles"} />
    </>
  );
}
