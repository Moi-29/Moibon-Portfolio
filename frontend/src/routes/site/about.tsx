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
        <div className="grid gap-10 md:grid-cols-12 md:gap-x-14 md:gap-y-0">
          {/* Row 1 — heading */}
          <div className="md:col-span-7">
            <ChannelHeader as="h1" index={1} section={{ ...intro, heading: intro.heading ?? profile.fullName }} className="mb-20" />
          </div>

          {/* Image — after heading in mobile source order; spans rows 1-2 on desktop */}
          {profile.portrait && (
            <aside className="md:col-span-4 md:col-start-9 md:row-start-1 md:row-span-2">
              <AboutPortrait profile={profile} />
            </aside>
          )}

          {/* Row 2 — content */}
          <div className="md:col-span-7">
            <AboutBody profile={profile} expanded />
          </div>
        </div>
      </section>
    </>
  );
}
