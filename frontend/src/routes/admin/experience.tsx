import { useLoaderData } from "react-router";
import { PageHeader } from "@/components/console/layout";
import { loadResource, ResourceSection, type ResourceData } from "@/features/resources/resource-section";
import { RESOURCES } from "@/features/resources/definitions";

export const handle = { title: "Experience" };

export function loader({ request }: { request: Request }) {
  return loadResource("experience", request);
}

export function ExperiencePage() {
  const data = useLoaderData() as ResourceData;
  return (
    <>
      <PageHeader title="Experience" description={RESOURCES.experience.description} />
      <ResourceSection resource="experience" data={data} icon="briefcase" />
    </>
  );
}
