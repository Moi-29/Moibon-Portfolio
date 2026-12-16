import { createHash } from "node:crypto";
import { db } from "../db";
import { env } from "../env";
import { consumeRateLimit, RATE_LIMITS } from "../rate-limit";
import { hashIdentifier } from "../request";
import { deviceFromUserAgent, isBot, referrerHost, type CollectInput } from "@shared/analytics";
import type { AnalyticsType } from "~/generated/prisma/client";

const DEDUPE_MINUTES = 30;

export type IngestResult = "recorded" | "duplicate" | "ignored" | "rate_limited";

/**
 * Privacy-preserving ingestion: no cookies, no raw IPs. The visitor hash rotates
 * daily (salt includes the UTC date), so a visitor cannot be followed across days.
 * Views of the same path by the same visitor hash within 30 minutes count once.
 */
export async function ingestEvent(input: CollectInput, meta: { ip: string; userAgent: string | null; siteHost: string; now?: Date }): Promise<IngestResult> {
  if (isBot(meta.userAgent)) return "ignored";
  if (input.path.startsWith("/admin") || input.path.startsWith("/api")) return "ignored";

  const limit = await consumeRateLimit(RATE_LIMITS.collect, hashIdentifier(meta.ip, "ip"));
  if (!limit.allowed) return "rate_limited";

  const now = meta.now ?? new Date();
  const day = now.toISOString().slice(0, 10);
  const salt = env().ANALYTICS_SALT ?? env().AUTH_SECRET;
  const visitorHash = createHash("sha256").update(`${day}:${salt}:${meta.ip}:${meta.userAgent ?? ""}`).digest("hex").slice(0, 32);

  let projectId: string | null = null;
  if (input.type === "PROJECT_VIEW") {
    if (!input.projectSlug) return "ignored";
    const project = await db.project.findFirst({ where: { slug: input.projectSlug, status: "PUBLISHED", deletedAt: null }, select: { id: true } });
    if (!project) return "ignored";
    projectId = project.id;
  }

  if (input.type === "PAGE_VIEW" || input.type === "PROJECT_VIEW") {
    const recent = await db.analyticsEvent.findFirst({
      where: { visitorHash, path: input.path, type: input.type as AnalyticsType, createdAt: { gte: new Date(now.getTime() - DEDUPE_MINUTES * 60_000) } },
      select: { id: true },
    });
    if (recent) return "duplicate";
  }

  await db.analyticsEvent.create({
    data: {
      type: input.type,
      path: input.path,
      projectId,
      label: input.type === "NAV_CLICK" ? (input.label ?? null) : null,
      referrerHost: referrerHost(input.referrer, meta.siteHost),
      device: deviceFromUserAgent(meta.userAgent),
      visitorHash,
      createdAt: now,
    },
  });
  return "recorded";
}

// ── Reporting (console) ────────────────────────────────────────────────────

export type Range = { from: Date; to: Date };

export function rangeFromPreset(preset: string | undefined, now = new Date()): Range & { preset: string } {
  const days = preset === "7d" ? 7 : preset === "90d" ? 90 : preset === "365d" ? 365 : 30;
  const to = now;
  const from = new Date(now.getTime() - days * 86_400_000);
  return { from, to, preset: `${days}d` };
}

export async function analyticsReport(range: Range) {
  const where = { createdAt: { gte: range.from, lte: range.to } };
  const [byDay, totals, uniques, topPaths, topProjects, referrers, devices, navClicks] = await Promise.all([
    db.$queryRaw<{ day: Date; views: bigint; visitors: bigint }[]>`
      SELECT date_trunc('day', "createdAt") AS day,
             count(*) FILTER (WHERE "type" IN ('PAGE_VIEW','PROJECT_VIEW')) AS views,
             count(DISTINCT "visitorHash") FILTER (WHERE "type" IN ('PAGE_VIEW','PROJECT_VIEW')) AS visitors
      FROM "AnalyticsEvent"
      WHERE "createdAt" >= ${range.from} AND "createdAt" <= ${range.to}
      GROUP BY 1 ORDER BY 1`,
    db.analyticsEvent.groupBy({ by: ["type"], where, _count: true }),
    db.$queryRaw<{ n: bigint }[]>`SELECT count(DISTINCT "visitorHash") AS n FROM "AnalyticsEvent" WHERE "type" IN ('PAGE_VIEW','PROJECT_VIEW') AND "createdAt" >= ${range.from} AND "createdAt" <= ${range.to}`,
    db.analyticsEvent.groupBy({ by: ["path"], where: { ...where, type: { in: ["PAGE_VIEW", "PROJECT_VIEW"] } }, _count: { _all: true }, orderBy: { _count: { path: "desc" } }, take: 10 }),
    db.analyticsEvent.groupBy({ by: ["projectId"], where: { ...where, type: "PROJECT_VIEW", projectId: { not: null } }, _count: { _all: true }, orderBy: { _count: { projectId: "desc" } }, take: 8 }),
    db.analyticsEvent.groupBy({ by: ["referrerHost"], where: { ...where, referrerHost: { not: null } }, _count: { _all: true }, orderBy: { _count: { referrerHost: "desc" } }, take: 8 }),
    db.analyticsEvent.groupBy({ by: ["device"], where: { ...where, type: { in: ["PAGE_VIEW", "PROJECT_VIEW"] } }, _count: { _all: true } }),
    db.analyticsEvent.groupBy({ by: ["label"], where: { ...where, type: "NAV_CLICK", label: { not: null } }, _count: { _all: true }, orderBy: { _count: { label: "desc" } }, take: 8 }),
  ]);

  const projects = topProjects.length
    ? await db.project.findMany({ where: { id: { in: topProjects.map((p) => p.projectId!) } }, select: { id: true, title: true, slug: true } })
    : [];
  const count = (t: string) => totals.find((x) => x.type === t)?._count ?? 0;

  // Fill missing days so charts show real zeros rather than skipping gaps.
  const series: { day: string; views: number; visitors: number }[] = [];
  const map = new Map(byDay.map((r) => [r.day.toISOString().slice(0, 10), r]));
  for (let d = new Date(Date.UTC(range.from.getUTCFullYear(), range.from.getUTCMonth(), range.from.getUTCDate())); d <= range.to; d = new Date(d.getTime() + 86_400_000)) {
    const key = d.toISOString().slice(0, 10);
    const r = map.get(key);
    series.push({ day: key, views: Number(r?.views ?? 0), visitors: Number(r?.visitors ?? 0) });
  }

  return {
    series,
    totals: {
      pageViews: count("PAGE_VIEW"),
      projectViews: count("PROJECT_VIEW"),
      contactSubmits: count("CONTACT_SUBMIT"),
      navClicks: count("NAV_CLICK"),
      visitors: Number(uniques[0]?.n ?? 0),
    },
    topPaths: topPaths.map((p) => ({ label: p.path, value: p._count._all })),
    topProjects: topProjects.map((p) => {
      const proj = projects.find((x) => x.id === p.projectId);
      return { label: proj?.title ?? "Deleted project", href: proj ? `/projects/${proj.slug}` : null, value: p._count._all };
    }),
    referrers: referrers.map((r) => ({ label: r.referrerHost!, value: r._count._all })),
    devices: devices.map((d) => ({ label: d.device, value: d._count._all })),
    navClicks: navClicks.map((n) => ({ label: n.label!, value: n._count._all })),
  };
}
export type AnalyticsReport = Awaited<ReturnType<typeof analyticsReport>>;
