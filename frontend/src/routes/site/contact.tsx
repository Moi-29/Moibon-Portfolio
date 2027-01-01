import { useLoaderData, useRouteLoaderData } from "react-router";
import type { SiteChrome, getPageContent } from "~/services/public.service";
import type { PageMeta } from "~/seo";
import { load } from "@/api/http";
import { Meta } from "@/components/site/meta";
import { ChannelHeader, EmptyChannel } from "@/components/site/channel";
import { UplinkForm } from "@/components/site/uplink-form";
import { safeHref } from "@/lib/utils";

type Data = { page: Awaited<ReturnType<typeof getPageContent>>; meta: PageMeta };

export function contactLoader({ request }: { request: Request }) {
  return load<Data>("/api/public/contact", request);
}

export function ContactPage() {
  const { page, meta } = useLoaderData() as Data;
  const chrome = useRouteLoaderData("site") as SiteChrome;
  const intro = page.sections.intro!;
  const { profile, social, settings } = chrome;
  return (
    <section id="contact" className="shell pb-[var(--section-pad)] pt-40">
      <Meta meta={meta} />
      <ChannelHeader as="h1" index={6} section={{ ...intro, body: intro.body ?? settings.contactIntro }} className="mb-20" />
      <div className="grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {settings.contactEnabled ? <UplinkForm /> : <EmptyChannel title="The uplink is closed." message="The contact form is not accepting messages right now." />}
        </div>
        <aside className="flex flex-col gap-8 lg:col-span-3 lg:col-start-10">
          {profile?.email && (
            <div>
              <p className="meta mb-2">Direct</p>
              <a href={`mailto:${profile.email}`} className="break-all text-silver hover:text-amber">{profile.email}</a>
            </div>
          )}
          {profile?.phone && (
            <div>
              <p className="meta mb-2">Phone</p>
              <a href={`tel:${profile.phone.replace(/\s+/g, "")}`} className="text-silver hover:text-amber">{profile.phone}</a>
            </div>
          )}
          {social.length > 0 && (
            <div>
              <p className="meta mb-2">Elsewhere</p>
              <ul className="flex flex-col gap-1.5">
                {social.map((s) => {
                  const href = safeHref(s.url);
                  return href ? (
                    <li key={s.id}>
                      <a href={href} target="_blank" rel="noopener noreferrer me" className="text-silver hover:text-amber">{s.label}</a>
                    </li>
                  ) : null;
                })}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
