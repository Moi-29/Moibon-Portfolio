import { Link } from "@/lib/router";
import { ArrowUpRight } from "lucide-react";
import type { SiteChrome } from "~/services/public.service";
import type { NavItem } from "@/lib/navigation";
import { safeHref } from "@/lib/utils";

/** Convert page paths to home-page hash anchors so footer links scroll to sections. */
function toHashHref(href: string): string {
  if (href === "/" || href.startsWith("http") || href.startsWith("#") || href.startsWith("/#")) return href;
  return `/#${href.replace(/^\//, "")}`;
}

export function SiteFooter({ chrome, navigation }: { chrome: SiteChrome; navigation: NavItem[] }) {
  const { settings, profile, social } = chrome;
  const owner = settings.copyrightName ?? profile?.fullName ?? settings.siteName;
  const year = new Date().getFullYear();
  return (
    <footer className="relative border-t border-line">
      <div className="shell grid gap-14 py-16 md:grid-cols-12 md:py-24">
        <div className="md:col-span-7">
          <p className="meta mb-6">End of transmission</p>
          <p className="display max-w-3xl text-balance text-headline text-ivory">{settings.footerStatement ?? owner}</p>
          {profile?.email && (
            <a href={`mailto:${profile.email}`} className="mt-8 inline-flex items-center gap-2 text-lede text-silver underline decoration-line-strong underline-offset-8 hover:text-amber hover:decoration-amber" data-cursor="Write">
              {profile.email}
            </a>
          )}
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-10 md:col-span-5 md:justify-items-end">
          <ul className="flex flex-col gap-2.5">
            <li className="meta mb-2">Channels</li>
            {navigation.map((n) => (
              <li key={n.id}>
                <a href={toHashHref(n.href)} className="text-sm text-silver hover:text-ivory">
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
          {social.length > 0 && (
            <ul className="flex flex-col gap-2.5">
              <li className="meta mb-2">Elsewhere</li>
              {social.map((s) => {
                const href = safeHref(s.url);
                return href ? (
                  <li key={s.id}>
                    <a href={href} target="_blank" rel="noopener noreferrer me" className="group inline-flex items-center gap-1 text-sm text-silver hover:text-ivory">
                      {s.label}
                      <ArrowUpRight className="size-3 opacity-50 group-hover:opacity-100" aria-hidden />
                    </a>
                  </li>
                ) : null;
              })}
            </ul>
          )}
        </nav>
      </div>
      <div className="shell flex flex-col gap-2 border-t border-line py-6 pb-24 sm:flex-row sm:items-center sm:justify-between lg:pb-6">
        <p className="meta">
          © {year} {owner}
        </p>
        {profile?.location && <p className="meta">{profile.location}</p>}
      </div>
    </footer>
  );
}
