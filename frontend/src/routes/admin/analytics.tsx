import { useLoaderData } from "react-router";
import { BarChart3 } from "lucide-react";
import type { AnalyticsReport } from "~/services/analytics.service";
import { load, qs } from "@/api/http";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/console/layout";
import { FilterTabs } from "@/components/console/controls";
import { BarList, TrafficChart } from "@/components/console/charts";

export const handle = { title: "Analytics" };

const DEVICE: Record<string, string> = { DESKTOP: "Desktop", MOBILE: "Mobile", TABLET: "Tablet", UNKNOWN: "Unknown" };

type Data = { preset: string; report: AnalyticsReport };

export function loader({ request }: { request: Request }) {
  return load<Data>(`/api/admin/analytics${qs({ range: new URL(request.url).searchParams.get("range") })}`, request);
}

export function AnalyticsPage() {
  const { preset, report: r } = useLoaderData() as Data;
  const range = { preset };
  const empty = r.totals.pageViews + r.totals.projectViews + r.totals.navClicks + r.totals.contactSubmits === 0;

  return (
    <>
      <PageHeader
        title="Analytics"
        description="First-party, cookieless analytics. Visitors are counted with a daily-rotating anonymous hash; bots and repeat views within 30 minutes are excluded."
        actions={<FilterTabs param="range" value={range.preset} options={[{ value: "7d", label: "7 days" }, { value: "30d", label: "30 days" }, { value: "90d", label: "90 days" }, { value: "365d", label: "12 months" }]} />}
      />
      {empty ? (
        <EmptyState icon={BarChart3} title="No visits recorded in this period" message="Analytics start recording as soon as people visit the public site. Visits from browsers with Do Not Track or Global Privacy Control enabled are not recorded." />
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatCard label="Unique visitors" value={r.totals.visitors} hint="Anonymous IDs rotate daily, so a returning visitor counts once per day" />
            <StatCard label="Page views" value={r.totals.pageViews} />
            <StatCard label="Project views" value={r.totals.projectViews} />
            <StatCard label="Navigation clicks" value={r.totals.navClicks} />
            <StatCard label="Contact submissions" value={r.totals.contactSubmits} href="/admin/inbox" />
          </div>
          <Panel title="Traffic" description="Views and unique visitors per day (UTC).">
            <TrafficChart data={r.series} />
          </Panel>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Most viewed projects">
              <BarList items={r.topProjects} emptyLabel="No project views yet." />
            </Panel>
            <Panel title="Top pages">
              <BarList items={r.topPaths.map((p) => ({ ...p, href: p.label }))} emptyLabel="No page views yet." />
            </Panel>
            <Panel title="Referrers" description="External sites that sent visitors (host only).">
              <BarList items={r.referrers} emptyLabel="No external referrers yet — visits came directly or from search with no referrer." />
            </Panel>
            <Panel title="Devices">
              <BarList items={r.devices.map((d) => ({ label: DEVICE[d.label] ?? d.label, value: d.value }))} emptyLabel="No device data yet." />
            </Panel>
            <Panel title="Navigation clicks" description="Which channels visitors open from the Tuner.">
              <BarList items={r.navClicks} emptyLabel="No navigation clicks recorded yet." />
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
