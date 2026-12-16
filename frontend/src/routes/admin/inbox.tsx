import { useLoaderData, useRouteLoaderData, useSearchParams } from "react-router";
import { Inbox } from "lucide-react";
import type { getMessage, listMessages, InboxFilter } from "~/services/contact.service";
import { load, qs } from "@/api/http";
import { EmptyState, PageHeader, Pagination } from "@/components/console/layout";
import { FilterTabs, SearchBox } from "@/components/console/controls";
import { InboxView } from "@/features/inbox/inbox-view";
import type { ShellData } from "./console-layout";
import type { Jsonify } from "@/lib/jsonify";

export const handle = { title: "Contact messages" };

type Data = Jsonify<Awaited<ReturnType<typeof listMessages>>> & {
  filter: InboxFilter;
  open: Jsonify<Awaited<ReturnType<typeof getMessage>>>;
  email: { configured: boolean; notifyTarget: boolean };
};

export function loader({ request }: { request: Request }) {
  const sp = new URL(request.url).searchParams;
  return load<Data>(`/api/admin/inbox${qs({ q: sp.get("q"), filter: sp.get("filter"), page: sp.get("page"), open: sp.get("open") })}`, request);
}

export function InboxPage() {
  const loaded = useLoaderData() as Data;
  const shell = useRouteLoaderData("console") as ShellData;
  const [params] = useSearchParams();
  const sp = { q: params.get("q") ?? undefined };
  const { filter, open, email } = loaded;
  const data = loaded;
  const page = loaded.page;

  return (
    <>
      <PageHeader title="Contact messages" description="Every submission from the public contact form, stored in the database." />
      {!email.configured && (
        <p className="mb-4 rounded-sm border border-line-strong bg-graphite/60 px-4 py-2.5 text-[13px] text-silver">
          Email notifications are not configured, so new messages only appear here. Set RESEND_API_KEY, EMAIL_FROM and CONTACT_NOTIFY_TO to be notified by email.
        </p>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox placeholder="Search name, email, subject…" />
        <FilterTabs
          param="filter"
          value={filter}
          options={[
            { value: "all", label: "Inbox" },
            { value: "new", label: "Unread", count: data.counts.NEW ?? 0 },
            { value: "read", label: "Read" },
            { value: "archived", label: "Archived", count: data.counts.ARCHIVED ?? 0 },
            { value: "trash", label: "Trash" },
          ]}
        />
      </div>
      {data.rows.length === 0 && !open ? (
        <EmptyState icon={Inbox} title={sp.q ? "No matching messages" : filter === "trash" ? "Trash is empty" : "No messages yet"} message={sp.q ? "Try another search." : "When visitors use the contact form, their messages arrive here. Make sure the contact channel is enabled in Settings."} />
      ) : (
        <InboxView
          rows={data.rows.map((r) => ({ id: r.id, name: r.name, email: r.email, subject: r.subject, preview: r.message.slice(0, 140), status: r.status, deleted: Boolean(r.deletedAt), createdAt: r.createdAt, emailDelivery: r.emailDelivery }))}
          open={
            open
              ? {
                  id: open.id,
                  name: open.name,
                  email: open.email,
                  subject: open.subject,
                  message: open.message,
                  status: open.status,
                  deleted: Boolean(open.deletedAt),
                  createdAt: open.createdAt,
                  emailDelivery: open.emailDelivery,
                  emailError: open.emailError,
                  activity: open.activity.map((a) => ({ id: a.id, type: a.type, detail: a.detail, createdAt: a.createdAt })),
                }
              : null
          }
          canPurge={shell.user.role === "ADMIN"}
        />
      )}
      <Pagination page={page} pageSize={data.pageSize} total={data.total} params={{ q: sp.q, filter }} basePath="/admin/inbox" />
    </>
  );
}
