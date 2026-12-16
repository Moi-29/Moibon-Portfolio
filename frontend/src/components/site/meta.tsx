import * as React from "react";
import type { PageMeta } from "~/seo";

/**
 * Writes server-computed document metadata into <head> (the page metadata
 * API): title, description, canonical, robots, Open Graph, Twitter and JSON-LD.
 * Tags it creates are marked and replaced on every navigation.
 */
const MARK = "data-meta";

function set(selector: string, create: () => HTMLElement, attrs: Record<string, string>) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    el.setAttribute(MARK, "");
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
}

function meta(key: "name" | "property", id: string, content: string | undefined) {
  if (!content) return;
  set(`meta[${key}="${id}"]`, () => document.createElement("meta"), { [key]: id, content });
}

export function applyMeta(m: Partial<PageMeta> & { title: string }) {
  document.head.querySelectorAll(`[${MARK}]`).forEach((el) => el.remove());
  document.title = m.title;
  meta("name", "description", m.description);
  meta("name", "robots", m.robots);
  meta("name", "application-name", m.applicationName);
  meta("name", "author", m.author);
  if (m.canonical) set('link[rel="canonical"]', () => document.createElement("link"), { rel: "canonical", href: m.canonical });
  if (m.og) {
    meta("property", "og:type", m.og.type);
    meta("property", "og:site_name", m.og.siteName);
    meta("property", "og:title", m.og.title);
    meta("property", "og:description", m.og.description);
    meta("property", "og:url", m.og.url);
    meta("property", "article:published_time", m.og.publishedTime);
    meta("property", "article:modified_time", m.og.modifiedTime);
    m.og.images?.forEach((img, i) => {
      const el = document.createElement("meta");
      el.setAttribute(MARK, "");
      el.setAttribute("property", "og:image");
      el.setAttribute("content", img.url);
      el.dataset.index = String(i);
      document.head.appendChild(el);
    });
  }
  if (m.twitter) {
    meta("name", "twitter:card", m.twitter.card);
    meta("name", "twitter:site", m.twitter.site);
    meta("name", "twitter:creator", m.twitter.creator);
    meta("name", "twitter:title", m.twitter.title);
    meta("name", "twitter:description", m.twitter.description);
    meta("name", "twitter:image", m.twitter.images?.[0]);
  }
  for (const data of m.jsonLd ?? []) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.setAttribute(MARK, "");
    script.textContent = JSON.stringify(data).replace(/</g, "\\u003c");
    document.head.appendChild(script);
  }
}

/** Declarative form used by route components. */
export function Meta({ meta: m }: { meta: Partial<PageMeta> & { title: string } }) {
  React.useEffect(() => applyMeta(m), [m]);
  return null;
}
