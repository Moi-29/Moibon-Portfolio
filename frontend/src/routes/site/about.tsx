import { useLoaderData } from "react-router";
import type { PublicProfile, getPageContent } from "~/services/public.service";
import type { PageMeta } from "~/seo";
import { load } from "@/api/http";
import { Meta } from "@/components/site/meta";
import { ChannelHeader } from "@/components/site/channel";
import { AboutBody, AboutPortrait } from "@/components/site/about-teaser";

type Data = { profile: PublicProfile; page: Awaited<ReturnType<typeof getPageContent>>; meta: PageMeta };

export function aboutLoader({ request }: { request: Request }) {
  return load<Data>("/api/public/about", request);
}

export function AboutPage() {
  const { profile, page, meta } = useLoaderData() as Data;
  const intro = page.sections.intro!;
  return (
    <>
      <Meta meta={meta} />
      <section className="shell pb-[var(--section-pad)] pt-40">
        <div className="about-grid">
          <div className="about-grid__heading">
            <ChannelHeader as="h1" index={1} section={{ ...intro, heading: intro.heading ?? profile.fullName }} className="mb-20" />
          </div>

          {profile.portrait && (
            <aside className="about-grid__portrait">
              <AboutPortrait profile={profile} />
            </aside>
          )}

          <div className="about-grid__content">
            <AboutBody profile={profile} expanded />
          </div>
        </div>
      </section>
    </>
  );
}
