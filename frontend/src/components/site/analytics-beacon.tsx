
import * as React from "react";
import { usePathname } from "@/lib/router";
import { API_URL } from "@/api/http";

/**
 * Sends one PAGE_VIEW (or PROJECT_VIEW on case-study routes) per navigation to
 * /api/collect. No cookies, no identifiers stored client-side. Respects Do Not
 * Track / Global Privacy Control. De-duplication and bot filtering happen server-side.
 */
export function AnalyticsBeacon() {
  const pathname = usePathname();
  const last = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;
    const project = /^\/projects\/([a-z0-9-]+)\/?$/.exec(pathname)?.[1];
    const body = JSON.stringify({
      type: project ? "PROJECT_VIEW" : "PAGE_VIEW",
      path: pathname,
      projectSlug: project,
      referrer: document.referrer || undefined,
    });
    // text/plain keeps the beacon a CORS "simple request" when the API is on another origin.
    const sent = navigator.sendBeacon?.(`${API_URL}/api/collect`, new Blob([body], { type: "text/plain" }));
    if (!sent) void fetch(`${API_URL}/api/collect`, { method: "POST", body, headers: { "content-type": "text/plain" }, keepalive: true, credentials: "omit" }).catch(() => {});
  }, [pathname]);

  return null;
}

/** Fire-and-forget interaction event (e.g. navigation or CTA clicks). */
export function trackEvent(type: "NAV_CLICK", label: string) {
  const body = JSON.stringify({ type, path: window.location.pathname, label });
  navigator.sendBeacon?.(`${API_URL}/api/collect`, new Blob([body], { type: "text/plain" }));
}
