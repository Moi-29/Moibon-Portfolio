import * as React from "react";
import Image from "@/components/ui/image";
import type { PublicProject } from "~/services/public.service";
import { Modal } from "./modal";

export function Gallery({ items, title }: { items: PublicProject["gallery"]; title: string }) {
  const [index, setIndex] = React.useState<number | null>(null);
  const current = index === null ? null : items[index];
  const step = (by: number) => setIndex((i) => ((i ?? 0) + by + items.length) % items.length);
  return (
    <section id="screenshots" aria-label="Screenshots" className="shell mt-8 scroll-mt-36">
      <p className="meta mb-5">Screenshots · {items.length}</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((g, i) => (
          <li key={g.media.id}>
            <button type="button" onClick={() => setIndex(i)} aria-label={g.caption || `Screenshot ${i + 1}`} className="relative block aspect-video w-full overflow-hidden rounded-lg border border-line-strong bg-surface transition hover:border-amber">
              <Image src={g.media.url} alt={g.media.alt || g.caption || title} fill sizes="(min-width:1024px) 25vw, 50vw" className="object-contain p-1.5" />
            </button>
            {g.caption && <p className="meta mt-2">{g.caption}</p>}
          </li>
        ))}
      </ul>
      {current && (
        <Modal title={current.caption || title} onClose={() => setIndex(null)}>
          <Image key={current.media.id} src={current.media.url} alt={current.media.alt || title} width={current.media.width ?? 1600} height={current.media.height ?? 1000} sizes="90vw" className="mx-auto h-auto max-h-[70vh] w-auto" />
          {items.length > 1 && (
            <div className="mt-3 flex justify-between text-sm">
              <button type="button" onClick={() => step(-1)}>← Previous</button>
              <button type="button" onClick={() => step(1)}>Next →</button>
            </div>
          )}
        </Modal>
      )}
    </section>
  );
}
