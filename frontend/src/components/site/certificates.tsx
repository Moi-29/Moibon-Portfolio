import * as React from "react";
import Image from "@/components/ui/image";
import { apiUrl } from "@/api/http";
import type { PublicArchive } from "~/services/public.service";
import { formatMonthYear, safeHref } from "@/lib/utils";
import { Modal } from "./modal";

type Certificate = PublicArchive["certifications"][number];

export function Certificates({ items }: { items: Certificate[] }) {
  const [open, setOpen] = React.useState<Certificate | null>(null);
  const isPdf = (c: Certificate) => c.media?.mimeType === "application/pdf";
  return (
    <div id="certifications">
      <h3 className="meta mb-6">Certifications</h3>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((c) => {
          const verify = safeHref(c.verificationUrl);
          return (
            <li key={c.id} className="overflow-hidden rounded-xl border border-line-strong bg-surface transition hover:-translate-y-1 hover:border-amber/50">
              {c.media && (
                <button type="button" onClick={() => setOpen(c)} aria-label={`View ${c.name}`} className="relative block aspect-[4/3] w-full overflow-hidden bg-graphite">
                  {isPdf(c) ? (
                    <iframe src={`${apiUrl(c.media.url)}#toolbar=0&navpanes=0&view=FitH`} title={c.name} loading="lazy" tabIndex={-1} className="pointer-events-none size-full" />
                  ) : (
                    <Image src={c.media.url} alt={c.media.alt || c.name} fill sizes="(min-width:1024px) 33vw, 100vw" className="object-contain p-3" />
                  )}
                </button>
              )}
              <div className="p-5">
                <p className="text-ivory">{c.name}</p>
                <p className="meta mt-1">{[c.issuer, c.issuedAt && formatMonthYear(c.issuedAt), c.credentialId && `ID ${c.credentialId}`].filter(Boolean).join(" · ")}</p>
                {verify && <a href={verify} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-xs text-amber">Verify ↗</a>}
              </div>
            </li>
          );
        })}
      </ul>
      {open?.media && (
        <Modal title={open.name} onClose={() => setOpen(null)}>
          {isPdf(open) ? (
            <iframe src={apiUrl(open.media.url)} title={open.name} className="h-[70vh] w-full" />
          ) : (
            <Image src={open.media.url} alt={open.name} width={open.media.width ?? 1600} height={open.media.height ?? 1200} sizes="90vw" className="mx-auto h-auto max-h-[75vh] w-auto" />
          )}
          <a href={apiUrl(open.media.url)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-xs text-amber">Open original ↗</a>
        </Modal>
      )}
    </div>
  );
}
