import Image from "@/components/ui/image";
import { ArrowUpRight, BadgeCheck } from "lucide-react";
import type { PublicArchive } from "~/services/public.service";
import { Reveal } from "@/components/motion/primitives";
import { formatMonthYear, pad2, safeHref } from "@/lib/utils";

/** Credentials, recognition, services and testimonials. Each block renders only if it has published records. */
export function Archive({ archive }: { archive: PublicArchive }) {
  const { certifications, achievements, services, testimonials } = archive;
  return (
    <div className="flex flex-col gap-24">
      {services.length > 0 && (
        <div>
          <h3 className="meta mb-8">Services</h3>
          <ol className="grid gap-px overflow-hidden rounded-sm border border-line bg-line md:grid-cols-2 xl:grid-cols-3">
            {services.map((s, i) => (
              <Reveal as="li" key={s.id} delay={i * 0.05} className="flex flex-col gap-4 bg-obsidian/85 p-8 backdrop-blur-sm">
                <span className="meta text-amber">{pad2(i + 1)}</span>
                <h4 className="display text-3xl text-ivory">{s.title}</h4>
                <p className="text-pretty text-muted">{s.description}</p>
                {s.deliverables.length > 0 && (
                  <ul className="mt-auto flex flex-wrap gap-2 pt-4">
                    {s.deliverables.map((d) => (
                      <li key={d} className="rounded-full border border-line-strong px-3 py-1 text-xs text-silver">
                        {d}
                      </li>
                    ))}
                  </ul>
                )}
              </Reveal>
            ))}
          </ol>
        </div>
      )}

      {(certifications.length > 0 || achievements.length > 0) && (
        <div className="grid gap-16 lg:grid-cols-2">
          {certifications.length > 0 && (
            <div>
              <h3 className="meta mb-6">Certifications</h3>
              <ul className="border-t border-line">
                {certifications.map((c) => {
                  const href = safeHref(c.verificationUrl);
                  return (
                    <li key={c.id} className="flex items-start justify-between gap-6 border-b border-line py-5">
                      <div>
                        <p className="text-ivory">{c.name}</p>
                        <p className="meta mt-1">
                          {c.issuer}
                          {c.issuedAt && ` · ${formatMonthYear(c.issuedAt)}`}
                          {c.credentialId && ` · ID ${c.credentialId}`}
                        </p>
                      </div>
                      {href && (
                        <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 text-xs text-silver hover:text-amber">
                          <BadgeCheck className="size-3.5" aria-hidden /> Verify
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {achievements.length > 0 && (
            <div>
              <h3 className="meta mb-6">Recognition</h3>
              <ul className="border-t border-line">
                {achievements.map((a) => {
                  const href = safeHref(a.url);
                  return (
                    <li key={a.id} className="border-b border-line py-5">
                      <p className="flex items-center justify-between gap-4 text-ivory">
                        {a.title}
                        {href && (
                          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${a.title} — details`} className="text-silver hover:text-amber">
                            <ArrowUpRight className="size-4" />
                          </a>
                        )}
                      </p>
                      <p className="meta mt-1">{[a.issuer, a.date && formatMonthYear(a.date)].filter(Boolean).join(" · ")}</p>
                      {a.description && <p className="mt-2 text-sm text-muted">{a.description}</p>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      {testimonials.length > 0 && (
        <div>
          <h3 className="meta mb-8">Received signals</h3>
          <div className="grid gap-10 md:grid-cols-2">
            {testimonials.map((t, i) => (
              <Reveal as="article" key={t.id} delay={i * 0.06} className="flex flex-col gap-6 border-l border-amber/50 pl-6">
                <blockquote className="display text-2xl leading-snug text-ivory sm:text-3xl">“{t.quote}”</blockquote>
                <footer className="flex items-center gap-3">
                  {t.avatar && <Image src={t.avatar.url} alt="" width={40} height={40} className="size-10 rounded-full object-cover" />}
                  <div>
                    <p className="text-sm text-ivory">{t.authorName}</p>
                    <p className="meta">{[t.authorRole, t.company].filter(Boolean).join(" · ")}</p>
                  </div>
                </footer>
              </Reveal>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
