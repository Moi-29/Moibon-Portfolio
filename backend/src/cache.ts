/**
 * Tag-based read cache for public queries.
 *
 * Every public read is wrapped with `cached()`; every successful mutation calls
 * `invalidate()` with the tags it affects, so changes are visible immediately on the
 * instance that handled the mutation. A short TTL bounds staleness when several API
 * instances run side by side (each has its own memory).
 */
export const TAGS = {
  profile: "profile",
  projects: "projects",
  project: (slug: string) => `project:${slug}`,
  skills: "skills",
  experience: "experience",
  education: "education",
  archive: "archive",
  pages: "pages",
  navigation: "navigation",
  settings: "settings",
  seo: "seo",
  social: "social",
} as const;

export type CacheTag = string;

const TTL_MS = Number(process.env.PUBLIC_CACHE_TTL_MS ?? 300_000);
const MAX_ENTRIES = 500;

type Entry = { value: Promise<unknown>; tags: string[]; expires: number };
const store = new Map<string, Entry>();

export function cached<A extends unknown[], R>(fn: (...args: A) => Promise<R>, keyParts: string[], tags: CacheTag[]) {
  return (...args: A): Promise<R> => {
    if (TTL_MS <= 0) return fn(...args);
    const key = JSON.stringify([keyParts, args]);
    const hit = store.get(key);
    if (hit && hit.expires > Date.now()) return hit.value as Promise<R>;
    const value = fn(...args);
    store.set(key, { value, tags, expires: Date.now() + TTL_MS });
    // Failed reads are never cached.
    value.catch(() => store.delete(key));
    if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value as string);
    return value;
  };
}

export function invalidate(...tags: CacheTag[]) {
  const set = new Set(tags);
  for (const [key, entry] of store) if (entry.tags.some((t) => set.has(t))) store.delete(key);
}

/** For tests and administrative resets. */
export function clearCache() {
  store.clear();
}
