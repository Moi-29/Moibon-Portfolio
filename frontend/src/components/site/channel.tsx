import { Link } from "@/lib/router";
import { ArrowUpRight, Radio } from "lucide-react";
import { SplitReveal, Reveal } from "@/components/motion/primitives";
import { cn, pad2, safeHref } from "@/lib/utils";
import type { ResolvedSection } from "@/lib/content/sections";

/** Standard opener for every channel: code + eyebrow, display heading, optional body and CTA. */
export function ChannelHeader({
  index,
  section,
  as: Heading = "h2",
  className,
  aside,
}: {
  index: number;
  section: Pick<ResolvedSection, "eyebrow" | "heading" | "body" | "ctaLabel" | "ctaHref">;
  as?: "h1" | "h2";
  className?: string;
  aside?: React.ReactNode;
}) {
  const href = safeHref(section.ctaHref);
  return (
    <header className={cn("grid gap-8 md:grid-cols-12 md:items-end", className)}>
      <div className="md:col-span-8">
        <p className="meta mb-5 flex items-center gap-3">
          <span className="text-amber">CH {pad2(index)}</span>
          <span className="h-px w-8 bg-line-strong" aria-hidden />
          {section.eyebrow && <span>{section.eyebrow}</span>}
        </p>
        {section.heading && (
          <Heading className={cn("display text-balance text-ivory", Heading === "h1" ? "text-display" : "text-headline")}>
            <SplitReveal text={section.heading} />
          </Heading>
        )}
      </div>
      <div className="flex flex-col gap-5 md:col-span-4 md:items-end md:text-right">
        {section.body && (
          <Reveal delay={0.15}>
            <p className="max-w-md text-pretty text-muted">{section.body}</p>
          </Reveal>
        )}
        {section.ctaLabel && href && (
          <Link href={href} className="group inline-flex items-center gap-2 text-sm text-ivory underline-offset-4 hover:text-amber" data-cursor="Open">
            {section.ctaLabel}
            <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        )}
        {aside}
      </div>
    </header>
  );
}

/** Honest empty state for public routes when nothing is published yet. */
export function EmptyChannel({ title, message, className }: { title: string; message: string; className?: string }) {
  return (
    <div className={cn("flex flex-col items-start gap-4 border-y border-line py-16", className)}>
      <Radio className="size-5 text-muted" aria-hidden />
      <p className="display text-title text-ivory">{title}</p>
      <p className="max-w-lg text-muted">{message}</p>
    </div>
  );
}
