import { useLoaderData } from "react-router";
import type { getEducation, getExperience, getPageContent } from "~/services/public.service";
import type { PageMeta } from "~/seo";
import { load } from "@/api/http";
import { Meta } from "@/components/site/meta";
import { ChannelHeader, EmptyChannel } from "@/components/site/channel";
import { Trace } from "@/components/site/trace";
import { EducationList } from "@/components/site/education-list";
import { experienceToTrace } from "@/components/site/trace-data";

type Data = {
  page: Awaited<ReturnType<typeof getPageContent>>;
  experience: Awaited<ReturnType<typeof getExperience>>;
  education: Awaited<ReturnType<typeof getEducation>>;
  meta: PageMeta;
};

export function experienceLoader({ request }: { request: Request }) {
  return load<Data>("/api/public/experience", request);
}

export function ExperiencePage() {
  const { page, experience, education, meta } = useLoaderData() as Data;
  const intro = page.sections.intro!;
  const edu = page.sections.education!;
  return (
    <section id="experience" className="shell pb-[var(--section-pad)] pt-40">
      <Meta meta={meta} />
      <ChannelHeader as="h1" index={3} section={intro} className="mb-20" />
      {experience.length ? <Trace entries={experience.map(experienceToTrace)} label="Experience" /> : <EmptyChannel title="The trace is empty." message="Professional experience will appear here once it is published." />}
      {education.length > 0 && edu.visible && (
        <div id="education" className="mt-16 scroll-mt-24">
          <ChannelHeader index={3} section={edu} className="mb-16" />
          <EducationList items={education} />
        </div>
      )}
    </section>
  );
}
