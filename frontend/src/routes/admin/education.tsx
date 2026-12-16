import { useLoaderData } from "react-router";
import { PageHeader } from "@/components/console/layout";
import { loadResource, ResourceSection, type ResourceData } from "@/features/resources/resource-section";
import { RESOURCES } from "@/features/resources/definitions";

export const handle = { title: "Education" };

export function loader({ request }: { request: Request }) {
  return loadResource("education", request);
}

export function EducationPage() {
  const data = useLoaderData() as ResourceData;
  return (
    <>
      <PageHeader title="Education" description={RESOURCES.education.description} />
      <ResourceSection resource="education" data={data} icon="graduation" />
    </>
  );
}
