import * as React from "react";
import { API_URL } from "@/api/http";

/**
 * Responsive image component: familiar props, same rendered <img> (fill → absolutely
 * positioned, transparent text colour, lazy unless `priority`). Responsive `srcset` candidates
 * come from the backend optimiser (`/api/image`), which resizes and re-encodes with sharp.
 */
type ImageProps = Omit<React.ComponentProps<"img">, "src" | "width" | "height" | "loading"> & {
  src: string;
  alt: string;
  fill?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  quality?: number;
};

const DEVICE = [640, 750, 828, 1080, 1200, 1920, 2048, 2560];
const SMALL = [64, 96, 128, 256, 384];

function optimised(src: string, w: number, q: number) {
  return `${API_URL}/api/image?url=${encodeURIComponent(src)}&w=${w}&q=${q}`;
}

function candidates(width: number | undefined, sizes: string | undefined) {
  if (sizes) return [...SMALL, ...DEVICE].filter((w) => w >= 256);
  if (width) {
    const all = [...SMALL, ...DEVICE];
    const pick = (target: number) => all.find((w) => w >= target) ?? all[all.length - 1]!;
    return [...new Set([pick(width), pick(width * 2)])];
  }
  return DEVICE;
}

export default function Image({ src, alt, fill, width, height, sizes, priority, quality = 75, className, style, ...rest }: ImageProps) {
  const optimisable = src.includes("/media/") || src.startsWith("http");
  const widths = candidates(fill ? undefined : width, sizes);
  const srcSet = optimisable ? (sizes || fill ? widths.map((w) => `${optimised(src, w, quality)} ${w}w`).join(", ") : widths.map((w, i) => `${optimised(src, w, quality)} ${i + 1}x`).join(", ")) : undefined;
  return (
    <img
      {...rest}
      alt={alt}
      src={optimisable ? optimised(src, widths[widths.length - 1]!, quality) : src}
      srcSet={srcSet}
      sizes={srcSet ? (sizes ?? (fill ? "100vw" : undefined)) : undefined}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      data-nimg={fill ? "fill" : "1"}
      className={className}
      style={fill ? { position: "absolute", height: "100%", width: "100%", inset: 0, color: "transparent", ...style } : { color: "transparent", ...style }}
    />
  );
}
