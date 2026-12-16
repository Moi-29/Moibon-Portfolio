
import * as React from "react";
import { ArrowUpRight } from "lucide-react";
import type { TraceEntry } from "./trace-data";
import { useMotionPreference } from "@/components/motion/motion-preference";
import { formatMonthYear, safeHref } from "@/lib/utils";

// A vertical carrier wave; drawn progressively by scroll.
const WAVE = (() => {
  let d = "M10 0";
  for (let y = 0; y <= 1000; y += 25) d += ` Q ${y % 50 === 0 ? 17 : 3} ${y + 12.5} 10 ${y + 25}`;
  return d;
})();

export function Trace({ entries, label }: { entries: TraceEntry[]; label: string }) {
  const { reduced } = useMotionPreference();
  const root = React.useRef<HTMLDivElement>(null);
  const path = React.useRef<SVGPathElement>(null);

  React.useEffect(() => {
    if (reduced || !root.current || !path.current) return;
    let ctx: { revert: () => void } | undefined;
    let cancelled = false;
    import("@/lib/gsap").then(({ gsap }) => {
      if (cancelled || !root.current) return;
      ctx = gsap.context(() => {
        gsap.fromTo(path.current, { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: root.current, start: "top 75%", end: "bottom 60%", scrub: 0.6 } });
        gsap.utils.toArray<HTMLElement>("[data-trace-node]").forEach((node) => {
          gsap.fromTo(node, { scale: 0 }, { scale: 1, duration: 0.6, ease: "back.out(3)", scrollTrigger: { trigger: node, start: "top 70%", once: true } });
        });
      }, root);
    });
    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, [reduced, entries]);

  return (
    <div ref={root} className="relative" role="list" aria-label={label}>
      <svg aria-hidden viewBox="0 0 20 1000" preserveAspectRatio="none" className="absolute bottom-0 left-[3px] top-2 h-full w-5 md:left-[calc(25%-10px)]">
        <path d={WAVE} fill="none" stroke="rgb(240 238 232 / 0.1)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path ref={path} d={WAVE} pathLength={1} strokeDasharray="1" strokeDashoffset={reduced ? 0 : undefined} fill="none" stroke="#E9A64B" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      {entries.map((e) => {
        const href = safeHref(e.orgUrl);
        return (
          <article key={e.id} role="listitem" className="relative grid gap-3 pb-16 pl-10 md:grid-cols-4 md:gap-10 md:pl-0">
            <span data-trace-node aria-hidden className="absolute left-[7px] top-1.5 size-[9px] rounded-full border border-amber bg-obsidian md:left-[calc(25%-4.5px)]" />
            <p className="meta md:pr-10 md:text-right">
              <time dateTime={e.start}>{formatMonthYear(e.start)}</time> — {e.current ? <span className="text-amber">Present</span> : e.end ? <time dateTime={e.end}>{formatMonthYear(e.end)}</time> : "—"}
            </p>
            <div className="md:col-span-3 md:pl-10">
              <h3 className="display text-title text-ivory">{e.title}</h3>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 text-silver">
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-amber">
                    {e.org} <ArrowUpRight className="size-3.5" aria-hidden />
                  </a>
                ) : (
                  e.org
                )}
                {e.meta.map((m) => (
                  <span key={m} className="meta">
                    {m}
                  </span>
                ))}
              </p>
              {e.description && <p className="mt-4 max-w-2xl text-pretty text-muted">{e.description}</p>}
              {e.points.length > 0 && (
                <ul className="mt-4 flex max-w-2xl flex-col gap-2">
                  {e.points.map((pt, i) => (
                    <li key={i} className="flex gap-3 text-sm text-silver">
                      <span className="mt-2 h-px w-3 shrink-0 bg-amber" aria-hidden />
                      {pt}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
