import { Outlet, useLoaderData, useLocation } from "react-router";
import type { SiteChrome } from "~/services/public.service";
import { load } from "@/api/http";
import { MotionPreferenceProvider } from "@/components/motion/motion-preference";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { SignalCursor } from "@/components/motion/cursor";
import { SignalStage } from "@/components/signal/signal-stage";
import { Tuner } from "@/components/site/tuner";
import { Link } from "@/lib/router";
import { SiteFooter } from "@/components/site/footer";
import { AnalyticsBeacon } from "@/components/site/analytics-beacon";
import { STANDARD_NAVIGATION, type NavItem } from "@/lib/navigation";
import { hash32 } from "@/lib/utils";

export async function siteLayoutLoader({ request }: { request: Request }) {
  return load<SiteChrome>("/api/public/chrome", request);
}

export function SiteLayout() {
  const chrome = useLoaderData() as SiteChrome;
  const { settings, profile } = chrome;
  const { pathname } = useLocation();
  const identity = profile?.fullName ?? settings.siteName;

  const navigation: NavItem[] = chrome.navigation.length
    ? chrome.navigation
    : STANDARD_NAVIGATION.map((n) => ({ id: n.href, label: n.label, href: n.href, channel: n.channel, external: false }));

  return (
    <MotionPreferenceProvider background={settings.backgroundMode} smoothScroll={settings.smoothScroll} customCursor={settings.customCursor}>
      <a href="#content" className="sr-only z-[90] rounded-sm bg-amber px-4 py-2 text-obsidian focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <SignalStage seed={hash32(identity)} />
      <Tuner items={navigation} wordmark={identity} title={profile?.title ?? null} />
      <main id="content" className="relative">
        {settings.maintenanceMode ? (
          <section className="shell flex min-h-[100svh] flex-col justify-center gap-6 py-32">
            <p className="meta"><span className="text-amber">CH —</span> Maintenance</p>
            <h1 className="display text-headline max-w-3xl text-balance text-ivory">Recalibrating the signal.</h1>
            <p className="max-w-lg text-muted">This site is briefly offline for maintenance. Please check back shortly.</p>
          </section>
        ) : (
          <Outlet />
        )}
      </main>
      {pathname !== "/" && (
        <Link id="back-home" href={pathname.startsWith("/projects") ? "/#projects" : "/"} className="fixed bottom-20 left-4 z-40 rounded-full border border-line-strong bg-obsidian/85 px-5 py-2.5 text-sm text-ivory shadow-xl backdrop-blur hover:border-amber lg:bottom-6">
          ← Home
        </Link>
      )}
      <SiteFooter chrome={chrome} navigation={navigation.filter((n) => !n.external)} />
      <SmoothScroll />
      <SignalCursor />
      <AnalyticsBeacon />
    </MotionPreferenceProvider>
  );
}
