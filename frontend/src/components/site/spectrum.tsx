import type { CSSProperties } from "react";
import type { SpectrumBand } from "~/services/public.service";

export function Spectrum({ bands }: { bands: SpectrumBand[] }) {
  return (
    <div id="skill-rows" className="flex flex-col gap-6">
      {bands.map((band, row) => {
        // Repeat short lists so one copy is always wider than the screen.
        const repeat = Math.max(1, Math.ceil(10 / band.skills.length));
        const skills = Array.from({ length: repeat }, () => band.skills).flat();
        return (
          <section key={band.id} id={`skills-${band.slug}`} aria-label={band.name}>
            <h3 className="meta mb-3 !text-amber">{band.name}</h3>
            <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
              <div className="skill-track" style={{ "--roll": `${skills.length * 3.5}s`, animationDirection: row % 2 ? "reverse" : "normal" } as CSSProperties}>
                {[0, 1].map((copy) => (
                  <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex gap-3 pr-3">
                    {skills.map((s, i) => (
                      <li key={`${s.id}-${i}`} aria-hidden={i >= band.skills.length || undefined} title={s.context ?? undefined} className="flex shrink-0 items-center gap-3 rounded-full border border-line-strong bg-gradient-to-b from-surface to-graphite px-6 py-3 transition hover:border-amber">
                        <span className="size-1.5 rounded-full bg-amber" aria-hidden />
                        <span className="display text-xl text-ivory">{s.name}</span>
                        {s.sinceYear && <span className="meta">since {s.sinceYear}</span>}
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
