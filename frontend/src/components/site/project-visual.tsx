import Image from "@/components/ui/image";
import type { PublicMedia } from "~/storage";
import { cn, hash32 } from "@/lib/utils";

/**
 * Project imagery. When no cover has been uploaded, renders an abstract "signal
 * plate" generated from the project slug — an identity graphic, not a fake screenshot.
 */
export function ProjectVisual({
  media,
  slug,
  title,
  className,
  priority,
  sizes = "(min-width: 1024px) 50vw, 100vw",
}: {
  media: PublicMedia | null;
  slug: string;
  title: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  if (media) {
    return (
      <div className={cn("relative overflow-hidden bg-graphite", className)}>
        <Image src={media.url} alt={media.alt || title} fill sizes={sizes} priority={priority} className="object-cover" />
      </div>
    );
  }
  const h = hash32(slug);
  const lines = Array.from({ length: 7 }, (_, i) => {
    const f = 1 + ((h >> (i * 3)) & 7) * 0.35;
    const a = 18 + ((h >> (i * 2)) & 15) * 2;
    const y = 120 + i * 22;
    const pts = Array.from({ length: 41 }, (_, k) => {
      const x = k * 15;
      return `${x},${(y + Math.sin((k / 40) * Math.PI * 2 * f + i) * a * Math.sin((k / 40) * Math.PI)).toFixed(1)}`;
    }).join(" ");
    return <polyline key={i} points={pts} fill="none" stroke={i === 3 ? "#E9A64B" : "#B9BEC7"} strokeOpacity={i === 3 ? 0.75 : 0.18 + i * 0.05} strokeWidth={i === 3 ? 1.4 : 0.8} />;
  });
  return (
    <div className={cn("relative overflow-hidden bg-[radial-gradient(80%_70%_at_30%_20%,#20242b,#111318_60%,#0b0c10)]", className)} role="img" aria-label={`${title} — signal plate`}>
      <svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        {lines}
      </svg>
      <span className="meta absolute bottom-4 left-4 !text-[10px]">SIG {h.toString(16).slice(0, 6).toUpperCase()}</span>
    </div>
  );
}
