import { useLoaderData } from "react-router";
import { PageHeader } from "@/components/console/layout";
import { loadResource, ResourceSection, type ResourceData } from "@/features/resources/resource-section";
import { RESOURCES } from "@/features/resources/definitions";

export const handle = { title: "Testimonials" };

export function loader({ request }: { request: Request }) {
  return loadResource("testimonial", request);
}

export function TestimonialsPage() {
  const data = useLoaderData() as ResourceData;
  return (
    <>
      <PageHeader title="Testimonials" description={RESOURCES.testimonial.description} />
      <ResourceSection resource="testimonial" data={data} icon="quote" />
    </>
  );
}
