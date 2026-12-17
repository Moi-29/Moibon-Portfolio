import * as React from "react";
import { Outlet, useLoaderData } from "react-router";
import type { SiteChrome } from "~/services/public.service";
import { load } from "@/api/http";
import { MotionPreferenceProvider } from "@/components/motion/motion-preference";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { SignalCursor } from "@/components/motion/cursor";
import { SignalStage } from "@/components/signal/signal-stage";
import { Tuner } from "@/components/site/tuner";
import { SiteFooter } from "@/components/site/footer";
import { Intro, INTRO_COOKIE } from "@/components/site/intro";
import { AnalyticsBeacon } from "@/components/site/analytics-beacon";
import { STANDARD_NAVIGATION, type NavItem } from "@/lib/navigation";
import { hash32 } from "@/lib/utils";

export async function siteLayoutLoader({ request }: { request: Request }) {
  return load<SiteChrome>("/api/public/chrome", request);
}

const hasIntroCookie = () => document.cookie.split("; ").some((c) => c.startsWith(`${INTRO_COOKIE}=`));

export function SiteLayout() {
  const chrome = useLoaderData() as SiteChrome;
  const { settings, profile } = chrome;

  // Remove the static boot intro (index.html) the moment real data is ready.
  React.useEffect(() => {
    document.getElementById("boot-intro")?.remove();
  }, []);
  const identity = profile?.fullName ?? settings.siteName;

  const navigation: NavItem[] = chrome.navigation.length
    ? chrome.navigation
    : STANDARD_NAVIGATION.map((n) => ({ id: n.href, label: n.label, href: n.href, channel: n.channel, external: false }));

  // Decided once per visit, as the server did per request.
  const [introCookie] = React.useState(hasIntroCookie);
  const showIntro = settings.introEnabled && Boolean(profile) && !introCookie;

  return (
    <MotionPreferenceProvider background={settings.backgroundMode} smoothScroll={settings.smoothScroll} customCursor={settings.customCursor}>
      <a href="#content" className="sr-only z-[90] rounded-sm bg-amber px-4 py-2 text-obsidian focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <SignalStage seed={hash32(identity)} />
      {showIntro && <Intro name={identity} title={profile?.title ?? null} />}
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
      <SiteFooter chrome={chrome} navigation={navigation.filter((n) => !n.external)} />
      <SmoothScroll />
      <SignalCursor />
      <AnalyticsBeacon />
    </MotionPreferenceProvider>
  );
}
