import { z } from "zod";

export const collectSchema = z.object({
  type: z.enum(["PAGE_VIEW", "PROJECT_VIEW", "NAV_CLICK"]),
  path: z.string().max(300).regex(/^\/[^\s]*$/),
  projectSlug: z.string().regex(/^[a-z0-9-]{1,80}$/).optional(),
  label: z.string().trim().max(80).optional(),
  referrer: z.string().max(500).optional(),
});
export type CollectInput = z.infer<typeof collectSchema>;

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link|whatsapp|telegrambot|discordbot|headless|lighthouse|pagespeed|preview|monitor|uptime|curl|wget|python-requests|axios|go-http-client|node-fetch/i;

export function isBot(ua: string | null | undefined) {
  return !ua || BOT.test(ua);
}

export function deviceFromUserAgent(ua: string | null | undefined): "DESKTOP" | "TABLET" | "MOBILE" | "UNKNOWN" {
  if (!ua) return "UNKNOWN";
  if (/ipad|tablet|(android(?!.*mobile))|kindle|silk/i.test(ua)) return "TABLET";
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return "MOBILE";
  if (/windows|macintosh|linux|cros/i.test(ua)) return "DESKTOP";
  return "UNKNOWN";
}

/** External referrer host only (no paths, no query strings); internal navigation returns null. */
export function referrerHost(referrer: string | undefined, siteHost: string): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    return host && host !== siteHost.replace(/^www\./, "") ? host.slice(0, 120) : null;
  } catch {
    return null;
  }
}
