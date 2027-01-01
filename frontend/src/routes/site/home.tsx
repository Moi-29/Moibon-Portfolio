import { Link } from "@/lib/router";
import { useLoaderData, useRouteLoaderData } from "react-router";
import { ArrowUpRight } from "lucide-react";
import type { getArchive, getExperience, getHomeProjects, getPageContent, getProfile, getSkillSpectrum, PublicArchive, PublicEducation, SiteChrome } from "~/services/public.service";
import type { PageMeta } from "~/seo";
import { load } from "@/api/http";
import { Meta } from "@/components/site/meta";
import { Hero } from "@/components/site/hero";
import { ChannelHeader } from "@/components/site/channel";
import { AboutBody, AboutPortrait } from "@/components/site/about-teaser";
import { Transmissions } from "@/components/site/transmissions";
import { Trace } from "@/components/site/trace";
import { experienceToTrace } from "@/components/site/trace-data";
import { Spectrum } from "@/components/site/spectrum";
import { EducationList } from "@/components/site/education-list";
import { Archive } from "@/components/site/archive";
import { UplinkForm } from "@/components/site/uplink-form";
import { NotBroadcasting } from "@/components/site/not-broadcasting";
import type { ResolvedSection } from "@/lib/content/sections";

type Awaited2<F extends (...a: never[]) => Promise<unknown>> = Awaited<ReturnType<F>>;
type HomeData = {
  profile: Awaited2<typeof getProfile>;
  page: Awaited2<typeof getPageContent>;
  home: Awaited2<typeof getHomeProjects>;
  experience: Awaited2<typeof getExperience>;
  spectrum: Awaited2<typeof getSkillSpectrum>;
  archive: Awaited2<typeof getArchive>;
  meta: PageMeta;
  education?: PublicEducation[];
};

function archiveIsEmpty(a: PublicArchive) {
  return !a.certifications.length && !a.achievements.length && !a.services.length && !a.testimonials.length;
}

export function homeLoader({ request }: { request: Request }) {
  return load<HomeData>("/api/public/home", request);
}

export function HomePage() {
  const chrome = useRouteLoaderData("site") as SiteChrome;
  const { profile, page, home, experience, spectrum, archive, meta, education = [] } = useLoaderData() as HomeData;

  if (!profile)
    return (
      <>
        <Meta meta={meta} />
        <NotBroadcasting siteName={chrome.settings.siteName} />
      </>
    );

  // Each channel renders only when it is visible and has real content.
  const renderers: Record<string, ((s: ResolvedSection, i: number) => React.ReactNode) | null> = {
    about:
      profile.summary || profile.philosophy || profile.approach || profile.interests.length
        ? (s, i) => (
            <div className="about-grid">
              <div className="about-grid__heading">
                <ChannelHeader index={i} section={s} />
              </div>
              {profile.portrait && (
                <aside className="about-grid__portrait">
                  <AboutPortrait profile={profile} />
                </aside>
              )}
              <div className="about-grid__content">
                <AboutBody profile={profile} />
              </div>
            </div>
          )
        : null,
    projects: home.projects.length
      ? (s, i) => (
          <>
            <ChannelHeader
              index={i}
              section={s}
              className="mb-14"
              aside={
                home.total > home.projects.length && (
                  <Link href="/projects" className="meta inline-flex items-center gap-1 hover:!text-ivory">
                    All {home.total} projects <ArrowUpRight className="size-3" />
                  </Link>
                )
              }
            />
            <Transmissions projects={home.projects} />
          </>
        )
      : null,
    experience: experience.length
      ? (s, i) => (
          <>
            <ChannelHeader index={i} section={s} className="mb-16" />
            <Trace entries={experience.slice(0, 4).map(experienceToTrace)} label="Experience" />
            {experience.length > 4 && (
              <Link href="/experience" className="meta mt-4 inline-flex items-center gap-1 hover:!text-ivory">
                Full trace <ArrowUpRight className="size-3" />
              </Link>
            )}
            {education.length > 0 && (
              <div id="education" className="mt-12 scroll-mt-24">
                <h3 className="meta mb-5">Education</h3>
                <EducationList items={education} />
              </div>
            )}
          </>
        )
      : null,
    skills: spectrum.length
      ? (s, i) => (
          <>
            <ChannelHeader index={i} section={s} className="mb-12" />
            <Spectrum bands={spectrum} />
          </>
        )
      : null,
    archive:
      chrome.settings.showArchive && !archiveIsEmpty(archive)
        ? (s, i) => (
            <>
              <ChannelHeader index={i} section={s} className="mb-16" />
              <Archive archive={archive} />
            </>
          )
        : null,
    contact: chrome.settings.contactEnabled
      ? (s, i) => (
          <>
            <ChannelHeader index={i} section={{ ...s, body: s.body ?? chrome.settings.contactIntro }} className="mb-16" />
            <UplinkForm />
          </>
        )
      : null,
  };

  const channels = Object.values(page.sections)
    .filter((s) => s.visible && renderers[s.key])
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <>
      <Meta meta={meta} />
      <Hero profile={profile} />
      {channels.map((section, i) => (
        <section key={section.key} id={section.key} aria-label={section.heading ?? section.key} className="shell scroll-mt-10 py-[var(--section-pad)]">
          {renderers[section.key]!(section, i + 1)}
        </section>
      ))}
    </>
  );
}
