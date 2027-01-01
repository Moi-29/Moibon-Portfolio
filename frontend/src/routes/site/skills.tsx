import { useLoaderData } from "react-router";
import type { SpectrumBand, getPageContent } from "~/services/public.service";
import type { PageMeta } from "~/seo";
import { load } from "@/api/http";
import { Meta } from "@/components/site/meta";
import { ChannelHeader, EmptyChannel } from "@/components/site/channel";
import { Spectrum } from "@/components/site/spectrum";

type Data = { page: Awaited<ReturnType<typeof getPageContent>>; bands: SpectrumBand[]; meta: PageMeta };

export function skillsLoader({ request }: { request: Request }) {
  return load<Data>("/api/public/skills", request);
}

export function SkillsPage() {
  const { page, bands, meta } = useLoaderData() as Data;
  return (
    <section id="skills" className="shell pb-[var(--section-pad)] pt-40">
      <Meta meta={meta} />
      <ChannelHeader as="h1" index={4} section={page.sections.intro!} className="mb-16" />
      {bands.length ? <Spectrum bands={bands} /> : <EmptyChannel title="No signals catalogued yet." message="Skills will appear here once they are published." />}
    </section>
  );
}
