import { Link } from "@/lib/router";
import type { SiteChrome } from "~/services/public.service";
import type { NavItem } from "@/lib/navigation";
import { safeHref } from "@/lib/utils";

const toHash = (href: string) => (href === "/" || /^(http|#|\/#)/.test(href) ? href : `/#${href.replace(/^\//, "")}`);

export function SiteFooter({ chrome, navigation }: { chrome: SiteChrome; navigation: NavItem[] }) {
  const { settings, profile, social } = chrome;
  const owner = settings.copyrightName ?? profile?.fullName ?? settings.siteName;
  const link = "text-silver transition hover:translate-x-1 hover:text-amber inline-block";
  return (
    <footer id="site-footer" className="relative overflow-hidden border-t border-line bg-obsidian/90">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber to-transparent" aria-hidden />
      <div className="shell py-14">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-line-strong bg-gradient-to-br from-surface to-graphite p-8 md:flex-row md:items-center md:p-10">
          <p className="display max-w-2xl text-3xl text-balance text-ivory md:text-5xl">{settings.footerStatement ?? owner}</p>
          {profile?.email && (
            <a href={`mailto:${profile.email}`} className="shrink-0 rounded-full bg-amber px-7 py-3 text-sm font-medium text-obsidian hover:bg-amber-soft">Email me ↗</a>
          )}
        </div>
        <div className="grid gap-10 py-12 sm:grid-cols-3">
          <div>
            <p className="display text-2xl text-ivory">{owner}</p>
            {profile?.title && <p className="mt-2 text-sm text-muted">{profile.title}</p>}
            {profile?.location && <p className="meta mt-3">{profile.location}</p>}
          </div>
          <nav aria-label="Footer">
            <p className="meta mb-4">Explore</p>
            <ul className="flex flex-col gap-2 text-sm">
              {navigation.map((n) => (
                <li key={n.id}><Link href={toHash(n.href)} className={link}>{n.label}</Link></li>
              ))}
            </ul>
          </nav>
          {social.length > 0 && (
            <div>
              <p className="meta mb-4">Connect</p>
              <ul className="flex flex-col gap-2 text-sm">
                {social.map((s) => safeHref(s.url) && (
                  <li key={s.id}><a href={safeHref(s.url)!} target="_blank" rel="noopener noreferrer me" className={link}>{s.label} ↗</a></li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-line pb-16 pt-6 lg:pb-0">
          <p className="meta">© {new Date().getFullYear()} {owner}</p>
          <a href="#content" className="meta hover:!text-amber">Back to top ↑</a>
        </div>
      </div>
    </footer>
  );
}
