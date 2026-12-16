/**
 * Typed content model for editable page sections. This is deliberately a fixed
 * registry (not a page builder): each page has known sections whose copy, CTA and
 * visibility are editable in the console. Defaults are interface copy only —
 * never personal details — and apply until a section is saved.
 */
export type SectionDefaults = { eyebrow?: string; heading?: string; body?: string; ctaLabel?: string; ctaHref?: string };
export type SectionDef = { label: string; description: string; defaults: SectionDefaults; cta?: boolean };
export type PageDef = { title: string; path: string; sections: Record<string, SectionDef> };

export const PAGE_REGISTRY = {
  home: {
    title: "Home",
    path: "/",
    sections: {
      about: { label: "About channel", description: "Intro to the About section on the home page.", defaults: { eyebrow: "Origin", heading: "About" }, cta: true },
      projects: { label: "Projects channel", description: "Heading above selected projects.", defaults: { eyebrow: "Transmissions", heading: "Selected work" }, cta: true },
      experience: { label: "Experience channel", description: "Heading above the experience trace.", defaults: { eyebrow: "Trace", heading: "Experience" } },
      skills: { label: "Skills channel", description: "Heading above the skills spectrum.", defaults: { eyebrow: "Spectrum", heading: "Capabilities" } },
      archive: { label: "Archive channel", description: "Certifications, achievements, services and testimonials.", defaults: { eyebrow: "Archive", heading: "Credentials & services" } },
      contact: { label: "Contact channel", description: "Heading for the contact section.", defaults: { eyebrow: "Uplink", heading: "Open a channel" } },
    },
  },
  about: {
    title: "About",
    path: "/about",
    sections: { intro: { label: "Page intro", description: "Opening of the About page.", defaults: { eyebrow: "Origin", heading: "About" } } },
  },
  projects: {
    title: "Projects",
    path: "/projects",
    sections: { intro: { label: "Page intro", description: "Opening of the projects index.", defaults: { eyebrow: "Transmissions", heading: "All projects" } } },
  },
  experience: {
    title: "Experience",
    path: "/experience",
    sections: {
      intro: { label: "Page intro", description: "Opening of the experience page.", defaults: { eyebrow: "Trace", heading: "Experience" } },
      education: { label: "Education block", description: "Heading for education records.", defaults: { eyebrow: "Formation", heading: "Education" } },
    },
  },
  skills: {
    title: "Skills",
    path: "/skills",
    sections: { intro: { label: "Page intro", description: "Opening of the skills page.", defaults: { eyebrow: "Spectrum", heading: "Capabilities" } } },
  },
  contact: {
    title: "Contact",
    path: "/contact",
    sections: { intro: { label: "Page intro", description: "Opening of the contact page.", defaults: { eyebrow: "Uplink", heading: "Contact" } } },
  },
} satisfies Record<string, PageDef>;

export type PageKey = keyof typeof PAGE_REGISTRY;
export const PAGE_KEYS = Object.keys(PAGE_REGISTRY) as PageKey[];

export type ResolvedSection = {
  key: string;
  eyebrow: string | null;
  heading: string | null;
  body: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  visible: boolean;
  sortOrder: number;
};
