import { useLoaderData, useSearchParams } from "react-router";
import { ShieldCheck } from "lucide-react";
import { load, qs } from "@/api/http";
import { EmptyState, PageHeader, Pagination, Panel, tableClass } from "@/components/console/layout";
import { SearchBox } from "@/components/console/controls";
import { Badge } from "@/components/ui/badge";
import { RevokeSessionButton } from "@/features/console/revoke-session";
import { formatDateTime, formatRelative } from "@/lib/utils";

export const handle = { title: "Activity & sessions" };

type Data = {
  isAdmin: boolean;
  currentSessionId: string;
  sessions: { id: string; userAgent: string | null; createdAt: string; lastSeenAt: string; user: { name: string; email: string } }[];
  logs: { id: string; action: string; entity: string; summary: string | null; createdAt: string; actor: { name: string } | null }[];
  total: number;
  page: number;
  pageSize: number;
};

export function loader({ request }: { request: Request }) {
  const sp = new URL(request.url).searchParams;
  return load<Data>(`/api/admin/security${qs({ q: sp.get("q"), page: sp.get("page") })}`, request);
}

function device(ua: string | null) {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Linux/.test(ua) ? "Linux" : "";
  return [browser, os].filter(Boolean).join(" · ");
}

export function SecurityPage() {
  const { isAdmin, currentSessionId, sessions, logs, total, page, pageSize } = useLoaderData() as Data;
  const [params] = useSearchParams();
  const sp = { q: params.get("q") ?? undefined };

  return (
    <>
      <PageHeader title="Activity & sessions" description={isAdmin ? "Every signed-in session and every administrative action across the console." : "Your signed-in sessions and your recent actions."} />
      <div className="flex flex-col gap-6">
        <Panel title="Active sessions" description="Sessions expire after 8 hours. Revoking signs that device out immediately." bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className={tableClass.table}>
              <thead className={tableClass.thead}>
                <tr>
                  {isAdmin && <th className={tableClass.th}>User</th>}
                  <th className={tableClass.th}>Device</th>
                  <th className={tableClass.th}>Signed in</th>
                  <th className={tableClass.th}>Last active</th>
                  <th className={`${tableClass.th} w-28`}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} className={tableClass.tr}>
                    {isAdmin && <td className={tableClass.td}>{s.user.name}<p className="text-xs text-muted">{s.user.email}</p></td>}
                    <td className={tableClass.td}>
                      {device(s.userAgent)} {s.id === currentSessionId && <Badge tone="amber" className="ml-1">This session</Badge>}
                    </td>
                    <td className={tableClass.td}>{formatDateTime(s.createdAt)}</td>
                    <td className={tableClass.td}>{formatRelative(s.lastSeenAt)}</td>
                    <td className={tableClass.td}><RevokeSessionButton id={s.id} self={s.id === currentSessionId} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Audit log" description="Append-only record of sign-ins and content changes. IP addresses are stored only as one-way hashes.">
          <div className="mb-4"><SearchBox placeholder="Filter by action or entity" /></div>
          {logs.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="No activity" message={sp.q ? "No entries match this filter." : "Actions will be recorded here."} />
          ) : (
            <div className={tableClass.wrap}>
              <table className={tableClass.table}>
                <thead className={tableClass.thead}>
                  <tr>
                    <th className={tableClass.th}>When</th>
                    <th className={tableClass.th}>Actor</th>
                    <th className={tableClass.th}>Action</th>
                    <th className={tableClass.th}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id} className={tableClass.tr}>
                      <td className={`${tableClass.td} whitespace-nowrap font-mono text-[11px]`}>{formatDateTime(l.createdAt)}</td>
                      <td className={tableClass.td}>{l.actor?.name ?? <span className="text-muted">System / anonymous</span>}</td>
                      <td className={tableClass.td}><code className="font-mono text-xs text-ivory">{l.action}</code></td>
                      <td className={tableClass.td}><span className="line-clamp-1">{[l.entity, l.summary].filter(Boolean).join(" · ")}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={page} pageSize={pageSize} total={total} params={{ q: sp.q }} basePath="/admin/security" />
        </Panel>
      </div>
    </>
  );
}
