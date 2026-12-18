import Image from "@/components/ui/image";
import { Reveal } from "@/components/motion/primitives";
import type { PublicProfile } from "~/services/public.service";
import { Blocks } from "./blocks";

/** Portrait figure — rendered separately on the /about page so it can sit in its own grid column. */
export function AboutPortrait({ profile }: { profile: PublicProfile }) {
  return (
    <Reveal>
      <figure className="relative">
        <div className="relative aspect-[4/5] overflow-hidden rounded-sm border border-line">
          <Image src={profile.portrait!.url} alt={profile.portrait!.alt || profile.fullName} fill sizes="(min-width: 768px) 30vw, 100vw" className="object-cover grayscale-[35%]" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(9,10,13,0.18)_0_1px,transparent_1px_3px)]" />
        </div>
        <figcaption className="meta mt-3 flex justify-between">
          <span>{profile.fullName}</span>
          {profile.location && <span>{profile.location}</span>}
        </figcaption>
      </figure>
    </Reveal>
  );
}

/**
 * Editorial About composition.
 * expanded=false (home channel): 2-column — summary left, portrait + details right.
 * expanded=true (/about page): single column of content; portrait is handled by the page.
 */
export function AboutBody({ profile, expanded = false }: { profile: PublicProfile; expanded?: boolean }) {
  if (!expanded) {
    return (
      <div className="grid gap-14 md:grid-cols-12">
        <div className="flex flex-col gap-10 md:col-span-7">
          {profile.summary && (
            <Reveal>
              <p className="text-pretty text-base leading-relaxed text-ivory">{profile.summary}</p>
            </Reveal>
          )}
          {profile.philosophy && (
            <Reveal delay={0.05}>
              <h3 className="meta mb-3">Philosophy</h3>
              <p className="text-pretty text-silver">{profile.philosophy}</p>
            </Reveal>
          )}
          {profile.approach && (
            <Reveal delay={0.1}>
              <h3 className="meta mb-3">Approach</h3>
              <p className="text-pretty text-silver">{profile.approach}</p>
            </Reveal>
          )}
          {profile.interests.length > 0 && (
            <Reveal delay={0.15}>
              <h3 className="meta mb-3">Interests</h3>
              <ul className="flex flex-wrap gap-2">
                {profile.interests.map((i) => (
                  <li key={i} className="rounded-full border border-line-strong px-3 py-1 text-sm text-silver">
                    {i}
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
        </div>
        {profile.portrait && (
          <aside className="md:col-span-4 md:col-start-9">
            <AboutPortrait profile={profile} />
          </aside>
        )}
      </div>
    );
  }

  // /about page — portrait is in its own grid column in the page, so just flow content.
  return (
    <div className="flex flex-col gap-10">
      {profile.summary && (
        <Reveal>
          <p className="text-pretty text-base leading-relaxed text-ivory">{profile.summary}</p>
        </Reveal>
      )}
      {profile.bio.length > 0 && (
        <Reveal className="max-w-2xl" delay={0.1}>
          <Blocks blocks={profile.bio} />
        </Reveal>
      )}
      {profile.philosophy && (
        <Reveal delay={0.05}>
          <h3 className="meta mb-3">Philosophy</h3>
          <p className="text-pretty text-silver">{profile.philosophy}</p>
        </Reveal>
      )}
      {profile.approach && (
        <Reveal delay={0.1}>
          <h3 className="meta mb-3">Approach</h3>
          <p className="text-pretty text-silver">{profile.approach}</p>
        </Reveal>
      )}
      {profile.interests.length > 0 && (
        <Reveal delay={0.15}>
          <h3 className="meta mb-3">Interests</h3>
          <ul className="flex flex-wrap gap-2">
            {profile.interests.map((i) => (
              <li key={i} className="rounded-full border border-line-strong px-3 py-1 text-sm text-silver">
                {i}
              </li>
            ))}
          </ul>
        </Reveal>
      )}
      {profile.cv && (
        <Reveal delay={0.2}>
          <a href={profile.cv.url} target="_blank" rel="noopener noreferrer" className="inline-flex w-fit items-center gap-2 rounded-full border border-line-strong px-5 py-2.5 text-sm text-ivory hover:border-amber hover:text-amber" data-cursor="CV">
            Download CV
          </a>
        </Reveal>
      )}
    </div>
  );
}
