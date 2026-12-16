import Image from "@/components/ui/image";
import { tokenizeInline, type Block } from "@/lib/content/blocks";
import type { PublicMedia } from "~/storage";
import { safeHref } from "@/lib/utils";

/** Inline renderer for the safe text syntax. Produces React nodes only — never HTML. */
export function Inline({ text }: { text: string }) {
  return (
    <>
      {tokenizeInline(text).map((t, i) => {
        switch (t.kind) {
          case "bold":
            return <strong key={i} className="font-semibold text-ivory">{t.value}</strong>;
          case "italic":
            return <em key={i} className="display text-[1.08em] italic">{t.value}</em>;
          case "code":
            return <code key={i} className="rounded-xs bg-surface px-1.5 py-0.5 font-mono text-[0.85em] text-amber-soft">{t.value}</code>;
          case "link": {
            const href = safeHref(t.href);
            return href ? (
              <a key={i} href={href} className="text-ivory underline decoration-amber/60 underline-offset-4 hover:decoration-amber" {...(href.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                {t.value}
              </a>
            ) : (
              <span key={i}>{t.value}</span>
            );
          }
          default:
            return <span key={i}>{t.value}</span>;
        }
      })}
    </>
  );
}

export function Blocks({ blocks, media = {} }: { blocks: Block[]; media?: Record<string, PublicMedia> }) {
  return (
    <div className="flex flex-col gap-6 text-[1.0625rem] leading-relaxed text-silver">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "paragraph":
            return <p key={i} className="text-pretty"><Inline text={b.text} /></p>;
          case "heading":
            return b.level === 2 ? (
              <h3 key={i} className="display mt-6 text-3xl text-ivory"><Inline text={b.text} /></h3>
            ) : (
              <h4 key={i} className="mt-4 text-lg font-medium text-ivory"><Inline text={b.text} /></h4>
            );
          case "list": {
            const List = b.ordered ? "ol" : "ul";
            return (
              <List key={i} className="flex flex-col gap-2.5">
                {b.items.map((item, j) => (
                  <li key={j} className="flex gap-4">
                    <span className="meta mt-1.5 w-5 shrink-0 text-amber">{b.ordered ? String(j + 1).padStart(2, "0") : "—"}</span>
                    <span><Inline text={item} /></span>
                  </li>
                ))}
              </List>
            );
          }
          case "quote":
            return (
              <figure key={i} className="my-4 border-l border-amber/60 pl-6">
                <blockquote className="display text-2xl leading-snug text-ivory"><Inline text={b.text} /></blockquote>
                {b.cite && <figcaption className="meta mt-3">{b.cite}</figcaption>}
              </figure>
            );
          case "code":
            return (
              <pre key={i} className="overflow-x-auto rounded-sm border border-line bg-graphite/90 p-5 font-mono text-[13px] leading-relaxed text-ivory">
                {b.language && <span className="meta mb-3 block">{b.language}</span>}
                <code>{b.code}</code>
              </pre>
            );
          case "callout":
            return (
              <aside key={i} className="rounded-sm border border-amber/25 bg-amber/[0.06] px-5 py-4 text-ivory">
                <Inline text={b.text} />
              </aside>
            );
          case "image": {
            const m = media[b.mediaId];
            if (!m) return null;
            return (
              <figure key={i} className="my-4">
                <Image src={m.url} alt={m.alt} width={m.width ?? 1600} height={m.height ?? 1000} sizes="(min-width: 1024px) 60vw, 100vw" className="h-auto w-full rounded-sm border border-line" />
                {b.caption && <figcaption className="meta mt-3">{b.caption}</figcaption>}
              </figure>
            );
          }
        }
      })}
    </div>
  );
}
