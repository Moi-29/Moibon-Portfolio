import { useLoaderData } from "react-router";
import { PageHeader } from "@/components/console/layout";
import { loadResource, ResourceSection, type ResourceData } from "@/features/resources/resource-section";
import { RESOURCES } from "@/features/resources/definitions";

export const handle = { title: "Services" };

export function loader({ request }: { request: Request }) {
  return loadResource("service", request);
}

export function ServicesPage() {
  const data = useLoaderData() as ResourceData;
  return (
    <>
      <PageHeader title="Services" description={RESOURCES.service.description} />
      <ResourceSection resource="service" data={data} icon="wrench" />
    </>
  );
}
