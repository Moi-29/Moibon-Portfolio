import { env } from "./env";
import { getPageContent, getSiteChrome, type PublicProject } from "./services/public.service";
import { PAGE_REGISTRY, type PageKey } from "@shared/content/sections";

/**
 * Document metadata computed on the server (database-driven), delivered with each public
 * page payload and written into <head> by the frontend. Mirrors the previous
 * layout + page metadata merge: page values override site defaults.
 */
export type OgImage = { url: string; width?: number; height?: number; alt?: string };
export type PageMeta = {
  title: string;
  description?: string;
  canonical?: string;
  robots: string;
  applicationName?: string;
  author?: string;
  og: { type: "website" | "article"; siteName?: string; title?: string; description?: string; url?: string; images?: OgImage[]; publishedTime?: string; modifiedTime?: string };
  twitter: { card: "summary" | "summary_large_image"; site?: string; creator?: string; title?: string; description?: string; images?: string[] };
  jsonLd?: object[];
};

function baseUrl(canonicalBase: string | null | undefined) {
  return (canonicalBase || env().SITE_URL).replace(/\/$/, "");
}

/** Site-wide defaults: title template, description, Open Graph, Twitter, robots. */
async function siteDefaults() {
  const { seo, profile, settings } = await getSiteChrome();
  const defaultTitle = seo?.defaultTitle ?? profile?.fullName ?? settings.siteName;
  const template = seo?.titleTemplate?.includes("%s") ? seo.titleTemplate : `%s — ${defaultTitle}`;
  const index = (seo?.allowIndexing ?? true) && !settings.maintenanceMode;
  const images: OgImage[] | undefined = seo?.ogImage
    ? [{ url: seo.ogImage.url, width: seo.ogImage.width ?? undefined, height: seo.ogImage.height ?? undefined, alt: seo.ogImage.alt }]
    : undefined;
  return {
    defaultTitle,
    template,
    base: baseUrl(seo?.canonicalBase),
    description: seo?.description ?? undefined,
    robots: index ? "index, follow" : "noindex, nofollow",
    images,
    siteName: settings.siteName,
    author: profile?.fullName,
    twitterHandle: seo?.twitterHandle ?? undefined,
  };
}

export async function pageMeta(key: PageKey): Promise<PageMeta> {
  const [d, page] = await Promise.all([siteDefaults(), getPageContent(key)]);
  const path = PAGE_REGISTRY[key].path;
  const pageTitle = page.seoTitle ?? (key === "home" ? undefined : page.title);
  const description = page.seoDescription ?? d.description;
  return {
    title: pageTitle ? d.template.replace("%s", pageTitle) : d.defaultTitle,
    description,
    canonical: `${d.base}${path === "/" ? "" : path}` || "/",
    robots: page.noIndex && d.robots.startsWith("index") ? "noindex, follow" : d.robots,
    applicationName: d.siteName,
    author: d.author,
    og: { type: "website", siteName: d.siteName, title: pageTitle ?? d.defaultTitle, description, url: `${d.base}${path === "/" ? "" : path}`, images: d.images },
    twitter: { card: d.images ? "summary_large_image" : "summary", site: d.twitterHandle, creator: d.twitterHandle, images: d.images?.map((i) => i.url) },
  };
}

export async function projectMeta(project: PublicProject): Promise<PageMeta> {
  const d = await siteDefaults();
  const title = project.seo.title ?? project.title;
  const description = project.seo.description ?? project.summary;
  const canonical = project.seo.canonicalUrl ?? `${d.base}/projects/${project.slug}`;
  const images: OgImage[] | undefined = project.cover
    ? [{ url: project.cover.url, alt: project.cover.alt || project.title, width: project.cover.width ?? undefined, height: project.cover.height ?? undefined }]
    : d.images;
  return {
    title: d.template.replace("%s", title),
    description,
    canonical,
    robots: project.seo.noIndex && d.robots.startsWith("index") ? "noindex, follow" : d.robots,
    applicationName: d.siteName,
    author: d.author,
    og: { type: "article", siteName: d.siteName, title, description, url: canonical, images, publishedTime: project.publishedAt ?? undefined, modifiedTime: project.updatedAt ?? undefined },
    twitter: { card: images ? "summary_large_image" : "summary", site: d.twitterHandle, creator: d.twitterHandle, title, description, images: images?.map((i) => i.url) },
  };
}

export async function notFoundMeta(): Promise<PageMeta> {
  const d = await siteDefaults();
  return { title: d.template.replace("%s", "Not found"), robots: "noindex", og: { type: "website", siteName: d.siteName }, twitter: { card: "summary" } };
}

/** JSON-LD structured data. */
export async function personJsonLd(input: { name: string; jobTitle: string; description?: string | null; sameAs: string[]; image?: string | null }) {
  const d = await siteDefaults();
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: input.name,
    jobTitle: input.jobTitle,
    description: input.description ?? undefined,
    url: d.base,
    sameAs: input.sameAs,
    image: input.image ?? undefined,
  };
}

export async function projectJsonLd(p: PublicProject, author: string | null) {
  const d = await siteDefaults();
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: p.title,
    description: p.summary,
    url: `${d.base}/projects/${p.slug}`,
    dateCreated: p.year ? String(p.year) : undefined,
    datePublished: p.publishedAt ?? undefined,
    dateModified: p.updatedAt ?? undefined,
    keywords: p.technologies.map((t) => t.name).join(", ") || undefined,
    author: author ? { "@type": "Person", name: author } : undefined,
    image: p.cover?.url,
  };
}

/** robots.txt and sitemap.xml (previously app/robots.ts and app/sitemap.ts). */
export async function robotsTxt() {
  const d = await siteDefaults();
  const allow = d.robots.startsWith("index");
  return allow
    ? `User-Agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\n\nSitemap: ${d.base}/sitemap.xml\n`
    : `User-Agent: *\nDisallow: /\n`;
}

export async function sitemapXml(slugs: { slug: string; updatedAt: string; noIndex: boolean }[]) {
  const d = await siteDefaults();
  if (!d.robots.startsWith("index")) return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n`;
  const pages = await Promise.all((Object.keys(PAGE_REGISTRY) as PageKey[]).map(async (k) => ({ key: k, page: await getPageContent(k) })));
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const urls = [
    ...pages
      .filter((p) => !p.page.noIndex)
      .map((p) => {
        const path = PAGE_REGISTRY[p.key].path;
        return `<url>\n<loc>${esc(`${d.base}${path === "/" ? "" : path}`)}</loc>\n<changefreq>weekly</changefreq>\n<priority>${p.key === "home" ? 1 : 0.7}</priority>\n</url>`;
      }),
    ...slugs
      .filter((s) => !s.noIndex)
      .map((s) => `<url>\n<loc>${esc(`${d.base}/projects/${s.slug}`)}</loc>\n<lastmod>${s.updatedAt}</lastmod>\n<changefreq>monthly</changefreq>\n<priority>0.8</priority>\n</url>`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
