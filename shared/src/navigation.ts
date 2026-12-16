/**
 * Structural fallback used only while no navigation items have been saved in the
 * console (Navigation → "Create standard navigation" writes these to the database).
 * Interface structure, not personal content.
 */
export const STANDARD_NAVIGATION = [
  { label: "Home", href: "/", channel: "Carrier" },
  { label: "About", href: "/about", channel: "Origin" },
  { label: "Projects", href: "/projects", channel: "Transmissions" },
  { label: "Experience", href: "/experience", channel: "Trace" },
  { label: "Skills", href: "/skills", channel: "Spectrum" },
  { label: "Contact", href: "/contact", channel: "Uplink" },
] as const;

export type NavItem = { id: string; label: string; href: string; channel: string | null; external: boolean };

/** Section id on the home page that corresponds to a route (e.g. "/projects" → "projects"). */
export function sectionIdForHref(href: string): string | null {
  if (href === "/") return "top";
  const m = /^\/([a-z0-9-]+)\/?$/.exec(href);
  return m ? m[1]! : null;
}
