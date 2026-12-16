
import * as React from "react";
import { Link } from "@/lib/router";
import { usePathname, useRouter, useSearchParams } from "@/lib/router";
import { Archive, ArchiveRestore, ArrowLeft, Mail, MailOpen, Reply, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/feedback";
import { purgeMessageAction, restoreMessageAction, setMessageStatusAction, trashMessageAction } from "@/api/inbox";
import { cn, formatDateTime, formatRelative } from "@/lib/utils";

type Row = { id: string; name: string; email: string; subject: string; preview: string; status: "NEW" | "READ" | "ARCHIVED"; deleted: boolean; createdAt: string; emailDelivery: string };
type Open = Omit<Row, "preview"> & { message: string; emailError: string | null; activity: { id: string; type: string; detail: string | null; createdAt: string }[] };

const DELIVERY: Record<string, { label: string; tone: "success" | "danger" | "neutral" | "amber" }> = {
  SENT: { label: "Email sent", tone: "success" },
  FAILED: { label: "Email failed", tone: "danger" },
  NOT_CONFIGURED: { label: "Email not configured", tone: "neutral" },
  PENDING: { label: "Email pending", tone: "amber" },
};

const ACTIVITY: Record<string, string> = {
  received: "Received",
  "email.sent": "Notification email sent",
  "email.failed": "Notification email failed",
  "email.not_configured": "Email not configured — stored only",
  "status.read": "Marked as read",
  "status.new": "Marked as unread",
  "status.archived": "Archived",
  trashed: "Moved to trash",
  restored: "Restored",
};

export function InboxView({ rows, open, canPurge }: { rows: Row[]; open: Open | null; canPurge: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToast();
  const [pending, start] = React.useTransition();
  const [confirm, setConfirm] = React.useState(false);

  // Opening an unread message marks it read (a POST via server action, never a side effect of GET).
  const openId = open?.id;
  const openIsNew = open?.status === "NEW" && !open.deleted;
  React.useEffect(() => {
    if (!openId || !openIsNew) return;
    void setMessageStatusAction({ id: openId, status: "READ" }).then((r) => r.ok && router.refresh());
  }, [openId, openIsNew, router]);

  const hrefFor = (id: string | null) => {
    const sp = new URLSearchParams(params.toString());
    if (id) sp.set("open", id);
    else sp.delete("open");
    return `${pathname}?${sp.toString()}`;
  };
  const run = (fn: () => Promise<{ ok: boolean; error?: { message: string } }>, msg: string, closeAfter = false) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast({ tone: "success", message: msg });
        if (closeAfter) router.replace(hrefFor(null));
        else router.refresh();
      } else toast({ tone: "error", message: res.error?.message ?? "Action failed." });
    });

  return (
    <div className="grid min-h-[60vh] overflow-hidden rounded-md border border-line lg:grid-cols-[minmax(18rem,26rem)_1fr]">
      <ul className={cn("divide-y divide-line overflow-y-auto border-line lg:max-h-[75vh] lg:border-r", open && "hidden lg:block")} aria-label="Messages">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={hrefFor(r.id)} scroll={false} aria-current={open?.id === r.id ? "true" : undefined} className={cn("flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-ivory/[0.03]", open?.id === r.id && "bg-ivory/[0.05]")}>
              <span className="flex items-center gap-2">
                {r.status === "NEW" && <span className="size-1.5 shrink-0 rounded-full bg-amber" aria-label="Unread" />}
                <span className={cn("truncate text-[13px]", r.status === "NEW" ? "font-semibold text-ivory" : "text-silver")}>{r.name}</span>
                <span className="ml-auto shrink-0 font-mono text-[10px] text-muted">{formatRelative(r.createdAt)}</span>
              </span>
              <span className={cn("truncate text-[13px]", r.status === "NEW" ? "text-ivory" : "text-silver")}>{r.subject}</span>
              <span className="line-clamp-1 text-xs text-muted">{r.preview}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section className={cn("flex flex-col", !open && "hidden lg:flex")} aria-label="Message">
        {!open ? (
          <div className="grid flex-1 place-items-center p-10 text-sm text-muted">Select a message to read it.</div>
        ) : (
          <>
            <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
              <Button variant="ghost" size="sm" className="lg:hidden" asChild>
                <Link href={hrefFor(null)} scroll={false}>
                  <ArrowLeft /> Back
                </Link>
              </Button>
              {open.deleted ? (
                <>
                  <Button size="sm" variant="outline" loading={pending} onClick={() => run(() => restoreMessageAction({ id: open.id }), "Message restored.")}>
                    <RotateCcw /> Restore
                  </Button>
                  {canPurge && (
                    <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
                      <Trash2 /> Delete permanently
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Button size="sm" variant="primary" asChild>
                    <a href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.subject}`)}`}>
                      <Reply /> Reply by email
                    </a>
                  </Button>
                  {open.status === "READ" && (
                    <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => setMessageStatusAction({ id: open.id, status: "NEW" }), "Marked as unread.", true)}>
                      <Mail /> Mark unread
                    </Button>
                  )}
                  {open.status === "NEW" && (
                    <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => setMessageStatusAction({ id: open.id, status: "READ" }), "Marked as read.")}>
                      <MailOpen /> Mark read
                    </Button>
                  )}
                  {open.status === "ARCHIVED" ? (
                    <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => setMessageStatusAction({ id: open.id, status: "READ" }), "Moved back to the inbox.")}>
                      <ArchiveRestore /> Unarchive
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" loading={pending} onClick={() => run(() => setMessageStatusAction({ id: open.id, status: "ARCHIVED" }), "Archived.", true)}>
                      <Archive /> Archive
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="ml-auto text-danger hover:text-danger" loading={pending} onClick={() => run(() => trashMessageAction({ id: open.id }), "Moved to trash.", true)}>
                    <Trash2 /> Delete
                  </Button>
                </>
              )}
            </header>
            <article className="flex-1 overflow-y-auto p-5 lg:max-h-[68vh]">
              <h2 className="text-lg font-semibold text-ivory">{open.subject}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                <span className="text-silver">{open.name}</span>
                <a href={`mailto:${open.email}`} className="text-amber underline underline-offset-2">{open.email}</a>
                <span className="font-mono text-[11px] text-muted">{formatDateTime(open.createdAt)}</span>
                {DELIVERY[open.emailDelivery] && <Badge tone={DELIVERY[open.emailDelivery]!.tone}>{DELIVERY[open.emailDelivery]!.label}</Badge>}
              </div>
              <p className="mt-6 whitespace-pre-wrap break-words text-sm leading-relaxed text-ivory">{open.message}</p>
              <div className="mt-8 border-t border-line pt-4">
                <p className="mb-2 text-xs font-medium text-muted">Activity</p>
                <ol className="flex flex-col gap-1.5 text-xs text-muted">
                  {open.activity.map((a) => (
                    <li key={a.id} className="flex gap-3">
                      <span className="w-32 shrink-0 font-mono text-[10.5px]">{formatDateTime(a.createdAt)}</span>
                      <span>
                        {ACTIVITY[a.type] ?? a.type}
                        {a.detail && <span className="text-danger"> — {a.detail}</span>}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </article>
          </>
        )}
      </section>
      {open && (
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Delete message permanently?"
          description="The message and its history will be removed. This cannot be undone."
          confirmLabel="Delete permanently"
          destructive
          loading={pending}
          onConfirm={() => {
            setConfirm(false);
            run(() => purgeMessageAction({ id: open.id }), "Message deleted.", true);
          }}
        />
      )}
    </div>
  );
}
