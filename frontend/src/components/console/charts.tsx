
import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Chart palette (validated for the dark console surface #111318 with the dataviz
 * validator: lightness band, chroma floor, CVD and normal-vision separation, contrast).
 * Series colours are deliberately not the UI amber, which stays reserved for actions.
 */
export const SERIES = { views: "#CF8F33", visitors: "#5A8CDB" } as const;

type Point = { day: string; views: number; visitors: number };

function niceMax(v: number) {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

const fmtDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });

/** Two-series daily line chart with crosshair tooltip, legend and an accessible table view. */
export function TrafficChart({ data }: { data: Point[] }) {
  const [hover, setHover] = React.useState<number | null>(null);
  const [table, setTable] = React.useState(false);
  const ref = React.useRef<SVGSVGElement>(null);
  const W = 720;
  const H = 220;
  const pad = { l: 36, r: 12, t: 12, b: 26 };
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.views, d.visitors)), 1));
  const x = (i: number) => pad.l + (data.length <= 1 ? 0 : (i / (data.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const path = (k: "views" | "visitors") => data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join("");
  const ticks = [0, max / 2, max];
  const labelEvery = Math.max(1, Math.ceil(data.length / 6));
  const h = hover !== null ? data[hover] : undefined;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <ul className="flex items-center gap-4 text-xs text-silver" aria-label="Legend">
          <li className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full" style={{ background: SERIES.views }} /> Views</li>
          <li className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full" style={{ background: SERIES.visitors }} /> Unique visitors</li>
        </ul>
        <button type="button" onClick={() => setTable((t) => !t)} className="text-xs text-muted underline-offset-2 hover:text-ivory hover:underline" aria-pressed={table}>
          {table ? "Show chart" : "Show table"}
        </button>
      </div>
      {table ? (
        <div className="max-h-64 overflow-y-auto rounded-sm border border-line">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-graphite text-muted"><tr><th className="px-3 py-1.5 font-medium">Day</th><th className="px-3 py-1.5 font-medium">Views</th><th className="px-3 py-1.5 font-medium">Visitors</th></tr></thead>
            <tbody>{data.map((d) => <tr key={d.day} className="border-t border-line text-silver"><td className="px-3 py-1">{fmtDay(d.day)}</td><td className="px-3 py-1 tabular-nums">{d.views}</td><td className="px-3 py-1 tabular-nums">{d.visitors}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg
            ref={ref}
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full"
            role="img"
            aria-label={`Daily views and unique visitors, ${data.length} days. Use “Show table” for values.`}
            onPointerMove={(e) => {
              const r = ref.current?.getBoundingClientRect();
              if (!r) return;
              const px = ((e.clientX - r.left) / r.width) * W;
              const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
              setHover(Math.min(data.length - 1, Math.max(0, i)));
            }}
            onPointerLeave={() => setHover(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="rgb(240 238 232 / 0.07)" />
                <text x={pad.l - 8} y={y(t) + 3.5} textAnchor="end" className="fill-muted font-mono text-[10px]">{t}</text>
              </g>
            ))}
            {data.map((d, i) =>
              i % labelEvery === 0 ? (
                <text key={d.day} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted font-mono text-[10px]">{fmtDay(d.day)}</text>
              ) : null,
            )}
            <path d={path("visitors")} fill="none" stroke={SERIES.visitors} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <path d={path("views")} fill="none" stroke={SERIES.views} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {h && hover !== null && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="rgb(240 238 232 / 0.25)" strokeDasharray="3 3" />
                {(["visitors", "views"] as const).map((k) => (
                  <circle key={k} cx={x(hover)} cy={y(h[k])} r={4.5} fill={SERIES[k]} stroke="#111318" strokeWidth={2} />
                ))}
              </g>
            )}
          </svg>
          {h && hover !== null && (
            <div
              className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-sm border border-line-strong bg-graphite/95 px-3 py-2 text-xs shadow-xl shadow-black/50"
              style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${x(hover) > W / 2 ? "calc(-100% - 12px)" : "12px"})` }}
            >
              <p className="mb-1 font-mono text-[10px] text-muted">{fmtDay(h.day)}</p>
              <p className="flex items-center justify-between gap-4 text-silver"><span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: SERIES.views }} />Views</span><span className="tabular-nums text-ivory">{h.views}</span></p>
              <p className="flex items-center justify-between gap-4 text-silver"><span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: SERIES.visitors }} />Visitors</span><span className="tabular-nums text-ivory">{h.visitors}</span></p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Ranked list with thin magnitude bars; every value is printed, so colour is never the only channel. */
export function BarList({ items, emptyLabel, format = (v) => String(v) }: { items: { label: string; value: number; href?: string | null }[]; emptyLabel: string; format?: (v: number) => string }) {
  if (!items.length) return <p className="py-6 text-center text-xs text-muted">{emptyLabel}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((it) => (
        <li key={it.label} className="group" title={`${it.label}: ${format(it.value)}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            {it.href ? (
              <a href={it.href} target="_blank" rel="noopener" className="truncate text-silver hover:text-ivory">{it.label}</a>
            ) : (
              <span className="truncate text-silver">{it.label}</span>
            )}
            <span className="shrink-0 font-mono text-xs tabular-nums text-ivory">{format(it.value)}</span>
          </div>
          <div className="h-1 rounded-full bg-ivory/[0.05]">
            <div className={cn("h-1 rounded-full transition-[width] duration-500")} style={{ width: `${(it.value / max) * 100}%`, background: SERIES.views }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
