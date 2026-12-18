import { Link } from "@/lib/router";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Magnetic, Reveal } from "@/components/motion/primitives";
import type { PublicProfile } from "~/services/public.service";
import { safeHref } from "@/lib/utils";

const AVAILABILITY = {
  AVAILABLE: { label: "Open to new work", tone: "bg-success" },
  SELECTIVE: { label: "Selectively available", tone: "bg-amber" },
  UNAVAILABLE: { label: "Not taking new work", tone: "bg-muted" },
} as const;

export function Hero({ profile }: { profile: PublicProfile }) {
  const status = AVAILABILITY[profile.availability];
  const primary = profile.primaryCta && safeHref(profile.primaryCta.href) ? profile.primaryCta : null;
  const secondary = profile.secondaryCta && safeHref(profile.secondaryCta.href) ? profile.secondaryCta : null;
  const [first, ...rest] = profile.fullName.split(" ");

  return (
    <section id="top" aria-labelledby="hero-name" className="relative flex min-h-[100svh] flex-col justify-center overflow-hidden">
      <div className="shell w-full pb-16 pt-28 sm:pb-20 md:pb-28 md:pt-36">
        <h1 id="hero-name" className="display text-display text-ivory">
          <span className="signal-lock block">{first ?? profile.fullName}</span>
          {rest.length > 0 && (
            <span className="signal-lock block italic text-silver [animation-delay:160ms]">{rest.join(" ")}</span>
          )}
        </h1>

        <div className="mt-5 grid gap-6 md:mt-6 md:gap-10 md:grid-cols-12 md:items-end">
          <Reveal className="md:col-span-6" delay={0.35}>
            <p className="meta mb-3 !text-silver">{profile.title}</p>
            {profile.headline && <p className="text-lede text-balance text-ivory">{profile.headline}</p>}
            {profile.positioning && <p className="mt-4 max-w-xl text-pretty text-muted">{profile.positioning}</p>}
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-line-strong bg-obsidian/40 px-3 py-1 text-xs text-silver backdrop-blur-sm">
              <span className={`size-1.5 rounded-full ${status.tone}`} aria-hidden />
              {profile.availabilityNote ?? status.label}
            </div>
          </Reveal>
          <Reveal className="flex flex-wrap items-center gap-4 md:col-span-6 md:justify-end" delay={0.5}>
            {primary && (
              <Magnetic>
                <Link href={safeHref(primary.href)!} className="group inline-flex h-12 items-center gap-3 rounded-full bg-amber px-6 text-[15px] font-medium text-obsidian transition-colors hover:bg-amber-soft" data-cursor="Go">
                  {primary.label}
                  <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </Magnetic>
            )}
            {secondary && (
              <Magnetic>
                <Link href={safeHref(secondary.href)!} className="inline-flex h-12 items-center gap-3 rounded-full border border-line-strong px-6 text-[15px] text-ivory backdrop-blur-sm transition-colors hover:border-ivory/50">
                  {secondary.label}
                </Link>
              </Magnetic>
            )}
          </Reveal>

          {/* Mobile ghost label — in flow, below buttons, hidden on md+ */}
          <div className="ghost-label-mobile flex md:!hidden" aria-hidden="true">
            <span className="ghost-label__word" data-text="SOFTWARE">SOFTWARE</span>
            <span className="ghost-label__word" data-text="ENGINEER">ENGINEER</span>
          </div>
        </div>
      </div>
      {/* Vertical channel label — sits in the left gutter, behind description */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 hidden w-[var(--gutter)] flex-col items-center justify-center md:flex"
        aria-hidden="true"
      >
        <span className="meta [writing-mode:vertical-rl] rotate-180 opacity-30 tracking-widest">
          <span className="text-amber">CH 00</span> — Carrier
        </span>
      </div>

      {/* Deep background ghost label — decorative watermark with glitch hover */}
      <div className="ghost-label pointer-events-auto" aria-hidden="true">
        <span className="ghost-label__word" data-text="SOFTWARE">SOFTWARE</span>
        <span className="ghost-label__word" data-text="ENGINEER">ENGINEER</span>
      </div>

      <a href="#about" className="meta absolute bottom-8 left-[var(--gutter)] hidden items-center gap-2 hover:!text-ivory sm:flex">
        <ArrowDownRight className="size-3.5" aria-hidden /> Tune in
      </a>
    </section>
  );
}
