import { useLoaderData, useRouteLoaderData, useSearchParams } from "react-router";
import { Link } from "@/lib/router";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import type { AnalyticsReport } from "~/services/analytics.service";
import type { integrationStatus } from "~/env";
import { load } from "@/api/http";
import { PageHeader, Panel, StatCard } from "@/components/console/layout";
import { BarList, TrafficChart } from "@/components/console/charts";
import type { ShellData } from "./console-layout";
import { formatRelative } from "@/lib/utils";

export const handle = { title: "Overview" };

type Data = {
  profile: { fullName: string } | null;
  published: number;
  drafts: number;
  messages: number;
  unread: number;
  skills: number;
  experience: number;
  recentMessages: { id: string; name: string; subject: string; status: "NEW" | "READ" | "ARCHIVED"; createdAt: string }[];
  recentActivity: { id: string; action: string; createdAt: string; actor: { name: string } | null }[];
  report: AnalyticsReport;
  integrations: ReturnType<typeof integrationStatus>;
};

export function loader({ request }: { request: Request }) {
  return load<Data>("/api/admin/overview", request);
}

export function OverviewPage() {
  const { profile, published, drafts, messages, unread, skills, experience, recentMessages, recentActivity, report, integrations } = useLoaderData() as Data;
  const shell = useRouteLoaderData("console") as ShellData;
  const [params] = useSearchParams();
  const denied = params.get("denied") ?? undefined;
  const visits = report.totals.pageViews + report.totals.projectViews;

  const onboarding = [
    { done: Boolean(profile), label: "Complete your profile", href: "/admin/profile" },
    { done: skills > 0, label: "Add skills & technologies", href: "/admin/skills" },
    { done: published > 0, label: "Publish your first project", href: "/admin/projects/new" },
    { done: experience > 0, label: "Add your experience", href: "/admin/experience" },
    { done: integrations.email.configured, label: "Configure email notifications (RESEND_API_KEY)", href: "/admin/settings" },
    { done: integrations.storage.productionReady, label: "Configure S3 media storage for production", href: "/admin/settings" },
  ];
  const remaining = onboarding.filter((o) => !o.done).length;

  return (
    <>
      <PageHeader title={`Welcome back, ${shell.user.name.split(" ")[0]}`} description="What is happening across your portfolio." />
      {denied && <p role="alert" className="mb-4 rounded-sm border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger">That area requires administrator access.</p>}

      {remaining > 0 && (
        <Panel title="Getting set up" description={`${onboarding.length - remaining} of ${onboarding.length} done. Each step reflects the real state of your site.`} className="mb-6">
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {onboarding.map((o) => (
              <li key={o.label}>
                <Link href={o.href} className="flex items-center gap-2.5 rounded-sm border border-line px-3 py-2.5 text-[13px] hover:border-line-strong">
                  {o.done ? <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Done" /> : <Circle className="size-4 shrink-0 text-muted" aria-label="To do" />}
                  <span className={o.done ? "text-muted line-through" : "text-ivory"}>{o.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Published projects" value={published} href="/admin/projects?filter=published" />
        <StatCard label="Draft projects" value={drafts} href="/admin/projects?filter=draft" />
        <StatCard label="Messages" value={messages} href="/admin/inbox" />
        <StatCard label="Unread messages" value={unread} href="/admin/inbox?filter=new" />
        <StatCard label="Visits · 30 days" value={visits} hint={`${report.totals.visitors} unique per day`} href="/admin/analytics" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Traffic · last 30 days" className="xl:col-span-2" actions={<Link href="/admin/analytics" className="text-xs text-muted hover:text-ivory">Details</Link>}>
          {visits === 0 ? <p className="py-12 text-center text-sm text-muted">No visits recorded yet. Share your portfolio to start seeing traffic.</p> : <TrafficChart data={report.series} />}
        </Panel>
        <Panel title="Most viewed projects">
          <BarList items={report.topProjects} emptyLabel="No project views in the last 30 days." />
        </Panel>
        <Panel title="Recent messages" className="xl:col-span-2" actions={<Link href="/admin/inbox" className="flex items-center gap-1 text-xs text-muted hover:text-ivory">Inbox <ArrowRight className="size-3" /></Link>} bodyClassName="p-0">
          {recentMessages.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">No messages yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {recentMessages.map((m) => (
                <li key={m.id}>
                  <Link href={`/admin/inbox?open=${m.id}`} className="flex items-center gap-3 px-5 py-3 text-[13px] hover:bg-ivory/[0.02]">
                    {m.status === "NEW" ? <span className="size-1.5 rounded-full bg-amber" aria-label="Unread" /> : <span className="size-1.5" />}
                    <span className="w-36 shrink-0 truncate text-ivory">{m.name}</span>
                    <span className="truncate text-silver">{m.subject}</span>
                    <span className="ml-auto shrink-0 font-mono text-[10px] text-muted">{formatRelative(m.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Recent activity" actions={<Link href="/admin/security" className="text-xs text-muted hover:text-ivory">All</Link>}>
          {recentActivity.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No activity yet.</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {recentActivity.map((a) => (
                <li key={a.id} className="text-[13px]">
                  <p className="text-silver">
                    <span className="text-ivory">{a.actor?.name ?? "System"}</span> · <code className="font-mono text-xs">{a.action}</code>
                  </p>
                  <p className="font-mono text-[10px] text-muted">{formatRelative(a.createdAt)}</p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </>
  );
}
