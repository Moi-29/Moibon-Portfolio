
import * as React from "react";
import { motion } from "motion/react";
import type { SpectrumBand } from "~/services/public.service";
import { useMotionPreference } from "@/components/motion/motion-preference";
import { cn } from "@/lib/utils";

type Skill = SpectrumBand["skills"][number];

/**
 * Capability spectrum. Each skill is a frequency line whose height is the number of
 * published projects that actually used it (a real relation in the database) —
 * not a self-assessed percentage. Focus or hover a line for its readout.
 */
export function Spectrum({ bands }: { bands: SpectrumBand[] }) {
  const { reduced } = useMotionPreference();
  const [focus, setFocus] = React.useState<Skill | null>(null);
  const max = Math.max(1, ...bands.flatMap((b) => b.skills.map((s) => s.projectCount)));
  const year = new Date().getFullYear();

  return (
    <div>
      <div className="mb-10 flex min-h-[4.5rem] flex-col justify-end border-b border-line pb-4" aria-live="polite">
        {focus ? (
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <p className="display text-title text-ivory">{focus.name}</p>
            <p className="meta !text-silver">
              {focus.projectCount > 0 ? `${focus.projectCount} published project${focus.projectCount === 1 ? "" : "s"}` : "No published project yet"}
              {focus.sinceYear ? ` · since ${focus.sinceYear} (${Math.max(0, year - focus.sinceYear)}y)` : ""}
            </p>
            {focus.context && <p className="w-full text-sm text-muted">{focus.context}</p>}
          </div>
        ) : (
          <p className="meta">Line height = published projects using the skill · select a line for details</p>
        )}
      </div>

      <div className="flex flex-col gap-12">
        {bands.map((band) => (
          <section key={band.id} aria-label={band.name} className="grid gap-5 md:grid-cols-12">
            <header className="md:col-span-3">
              <h3 className="display text-2xl text-ivory">{band.name}</h3>
              <p className="meta mt-1">{band.skills.length} signals</p>
            </header>

            {/* Desktop / tablet: spectrum analyser */}
            <ul className="hidden h-56 items-end gap-x-3 overflow-x-auto pb-1 no-scrollbar sm:flex md:col-span-9">
              {band.skills.map((s, i) => {
                const h = 14 + (86 * s.projectCount) / max;
                const isFocus = focus?.id === s.id;
                return (
                  <li key={s.id} className="flex h-full shrink-0 flex-col items-center justify-end gap-3">
                    <button
                      type="button"
                      onPointerEnter={() => setFocus(s)}
                      onFocus={() => setFocus(s)}
                      onClick={() => setFocus(s)}
                      className="group flex h-[calc(100%-5.5rem)] w-6 items-end justify-center"
                      aria-label={`${s.name}: ${s.projectCount} published projects${s.sinceYear ? `, since ${s.sinceYear}` : ""}`}
                    >
                      <motion.span
                        className={cn("block w-px origin-bottom transition-colors", isFocus ? "bg-amber" : "bg-silver/60 group-hover:bg-ivory")}
                        style={{ height: `${h}%` }}
                        initial={reduced ? false : { scaleY: 0 }}
                        whileInView={{ scaleY: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: i * 0.035 }}
                      />
                    </button>
                    <span className={cn("meta h-20 !text-[10px] [writing-mode:vertical-rl] rotate-180", isFocus && "!text-ivory")}>{s.name}</span>
                  </li>
                );
              })}
            </ul>

            {/* Phones: readable list with inline level */}
            <ul className="flex flex-col divide-y divide-line border-y border-line sm:hidden">
              {band.skills.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-4 py-3">
                  <span className="text-sm text-ivory">{s.name}</span>
                  <span className="flex items-center gap-3">
                    <span className="block h-px w-20 bg-line-strong">
                      <span className="block h-px bg-amber" style={{ width: `${(100 * s.projectCount) / max}%` }} />
                    </span>
                    <span className="meta w-8 text-right">{s.projectCount}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
