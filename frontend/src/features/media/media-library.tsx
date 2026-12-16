
import * as React from "react";
import Image from "@/components/ui/image";
import { useRouter } from "@/lib/router";
import { Copy, FileText, ImageOff, Images, Loader2, RefreshCw, RotateCcw, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Textarea, fieldAria } from "@/components/ui/field";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/feedback";
import { EmptyState } from "@/components/console/layout";
import { uploadFile, type PickedMedia } from "@/components/console/media-picker";
import { findOrphansAction, mediaUsageAction, purgeMediaAction, restoreMediaAction, trashMediaAction, trashOrphansAction, updateMediaAction } from "@/api/media";
import { cn, formatBytes, formatRelative } from "@/lib/utils";

export type LibraryItem = { id: string; url: string; filename: string; title: string | null; alt: string | null; kind: "IMAGE" | "DOCUMENT"; mimeType: string; bytes: number; width: number | null; height: number | null; createdAt: string };

export function MediaLibrary({ items, view, canPurge }: { items: LibraryItem[]; view: "active" | "trash"; canPurge: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [selected, setSelected] = React.useState<LibraryItem | null>(null);
  const [uploads, setUploads] = React.useState<{ name: string; status: "uploading" | "done" | "error"; message?: string }[]>([]);
  const [dragging, setDragging] = React.useState(false);
  const [orphans, setOrphans] = React.useState<{ id: string; filename: string; bytes: number }[] | null>(null);
  const [pending, start] = React.useTransition();
  const input = React.useRef<HTMLInputElement>(null);
  // Uploaded assets are shown immediately from the server's response, then reconciled by refresh.
  const [uploaded, setUploaded] = React.useState<LibraryItem[]>([]);
  React.useEffect(() => setUploaded([]), [items]);
  const shown = React.useMemo(() => [...uploaded.filter((u) => !items.some((i) => i.id === u.id)), ...items], [uploaded, items]);

  async function handleFiles(files: FileList | File[]) {
    const list = Array.from(files).slice(0, 20);
    if (!list.length) return;
    setUploads(list.map((f) => ({ name: f.name, status: "uploading" })));
    for (let i = 0; i < list.length; i++) {
      const res = await uploadFile(list[i]!);
      if (res.ok && !res.data.duplicate) {
        const a = res.data.asset as PickedMedia & { title?: string | null; bytes?: number; createdAt?: string };
        setUploaded((u) => [{ id: a.id, url: a.url, filename: a.filename, title: a.title ?? null, alt: a.alt, kind: a.kind, mimeType: a.mimeType, bytes: a.bytes ?? 0, width: a.width, height: a.height, createdAt: a.createdAt ?? new Date().toISOString() }, ...u]);
      }
      setUploads((u) => u.map((x, j) => (j === i ? (res.ok ? { ...x, status: "done", message: res.data.duplicate ? "Already in library" : undefined } : { ...x, status: "error", message: res.error.message }) : x)));
    }
    start(() => router.refresh());
  }

  return (
    <div
      className="flex flex-col gap-4"
      onDragOver={(e) => {
        if (view !== "active") return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        if (view !== "active") return;
        e.preventDefault();
        setDragging(false);
        void handleFiles(e.dataTransfer.files);
      }}
    >
      {view === "active" && (
        <div className={cn("flex flex-col items-center justify-center gap-2 rounded-md border border-dashed px-6 py-8 text-center transition-colors", dragging ? "border-amber bg-amber/5" : "border-line-strong")}>
          <Upload className="size-5 text-muted" aria-hidden />
          <p className="text-sm text-silver">Drag files here, or</p>
          <input ref={input} type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/avif,image/gif,application/pdf" onChange={(e) => e.target.files && handleFiles(e.target.files)} />
          <Button size="sm" variant="primary" onClick={() => input.current?.click()}>
            Choose files
          </Button>
          <p className="text-xs text-muted">JPEG, PNG, WebP, AVIF, GIF up to 10 MB · PDF up to 15 MB. Images are optimised and stripped of metadata.</p>
        </div>
      )}

      {uploads.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-md border border-line p-3 text-[13px]" aria-live="polite">
          {uploads.map((u, i) => (
            <li key={i} className="flex items-center gap-2">
              {u.status === "uploading" ? <Loader2 className="size-3.5 animate-spin text-muted" /> : u.status === "done" ? <span className="size-1.5 rounded-full bg-success" /> : <span className="size-1.5 rounded-full bg-danger" />}
              <span className="truncate text-silver">{u.name}</span>
              {u.message && <span className={cn("text-xs", u.status === "error" ? "text-danger" : "text-muted")}>— {u.message}</span>}
            </li>
          ))}
          {uploads.every((u) => u.status !== "uploading") && (
            <li>
              <button type="button" className="text-xs text-muted hover:text-ivory" onClick={() => setUploads([])}>
                Dismiss
              </button>
            </li>
          )}
        </ul>
      )}

      {view === "active" && (
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="ghost"
            loading={pending}
            onClick={() =>
              start(async () => {
                const res = await findOrphansAction({});
                if (res.ok) setOrphans(res.data);
                else toast({ tone: "error", message: res.error.message });
              })
            }
          >
            <RefreshCw /> Find unused files
          </Button>
        </div>
      )}

      {shown.length === 0 ? (
        <EmptyState icon={view === "trash" ? Trash2 : Images} title={view === "trash" ? "Trash is empty" : "No media yet"} message={view === "trash" ? "Files you remove appear here until they are deleted permanently." : "Upload images for projects, your portrait or your CV."} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {shown.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => setSelected(m)} className="group flex w-full flex-col gap-2 rounded-md border border-line bg-graphite/40 p-2 text-left transition-colors hover:border-line-strong focus-visible:border-amber">
                <span className="relative block aspect-[4/3] overflow-hidden rounded-sm bg-surface">
                  {m.kind === "IMAGE" ? <Image src={m.url} alt={m.alt ?? ""} fill sizes="(min-width: 1280px) 16vw, (min-width: 640px) 30vw, 50vw" className="object-cover" /> : <FileText className="absolute left-1/2 top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-muted" />}
                  {m.kind === "IMAGE" && !m.alt && <Badge tone="amber" className="absolute left-1.5 top-1.5">No alt</Badge>}
                </span>
                <span className="truncate px-0.5 text-xs text-silver">{m.filename}</span>
                <span className="px-0.5 font-mono text-[10px] text-muted">
                  {formatBytes(m.bytes)}
                  {m.width ? ` · ${m.width}×${m.height}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && <MediaDetails key={selected.id} item={selected} view={view} canPurge={canPurge} onClose={() => setSelected(null)} />}

      <Dialog open={orphans !== null} onOpenChange={(o) => !o && setOrphans(null)}>
        <DialogContent title="Unused files" description="Files older than 24 hours that are not referenced anywhere on the site.">
          {orphans && orphans.length === 0 ? (
            <p className="text-sm text-muted">Every file is in use. Nothing to clean up.</p>
          ) : (
            <>
              <ul className="mb-4 max-h-64 overflow-y-auto text-[13px] text-silver">
                {orphans?.map((o) => (
                  <li key={o.id} className="flex justify-between border-b border-line py-1.5">
                    <span className="truncate">{o.filename}</span>
                    <span className="font-mono text-xs text-muted">{formatBytes(o.bytes)}</span>
                  </li>
                ))}
              </ul>
              {canPurge ? (
                <Button
                  variant="danger"
                  size="sm"
                  loading={pending}
                  onClick={() =>
                    start(async () => {
                      const res = await trashOrphansAction({});
                      if (res.ok) {
                        toast({ tone: "success", message: `${res.data.count} file(s) moved to the trash.` });
                        setOrphans(null);
                        router.refresh();
                      } else toast({ tone: "error", message: res.error.message });
                    })
                  }
                >
                  Move all to trash
                </Button>
              ) : (
                <p className="text-xs text-muted">An administrator can move these to the trash.</p>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MediaDetails({ item, view, canPurge, onClose }: { item: LibraryItem; view: "active" | "trash"; canPurge: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = React.useState({ filename: item.filename, title: item.title ?? "", alt: item.alt ?? "" });
  const [usage, setUsage] = React.useState<{ total: number; places: string[] } | null>(null);
  const [confirm, setConfirm] = React.useState<"trash" | "purge" | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string[] | undefined>>({});
  const [pending, start] = React.useTransition();
  const replaceInput = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    void mediaUsageAction({ id: item.id }).then((r) => r.ok && setUsage(r.data));
  }, [item.id]);

  const run = (fn: () => Promise<{ ok: boolean; error?: { message: string } }>, msg: string, close = false) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast({ tone: "success", message: msg });
        router.refresh();
        if (close) onClose();
      } else toast({ tone: "error", message: res.error?.message ?? "Action failed." });
    });

  const absoluteUrl = item.url.startsWith("http") ? item.url : `${typeof window !== "undefined" ? window.location.origin : ""}${item.url}`;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={item.filename} description={`${item.kind === "IMAGE" ? "Image" : "Document"} · ${formatBytes(item.bytes)} · uploaded ${formatRelative(item.createdAt)}`} wide>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-3">
            <div className="relative aspect-[4/3] overflow-hidden rounded-sm border border-line bg-surface">
              {item.kind === "IMAGE" ? <Image src={item.url} alt={item.alt ?? ""} fill sizes="400px" className="object-contain" /> : <FileText className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 text-muted" />}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(absoluteUrl).then(() => toast({ tone: "info", message: "URL copied." }))}>
                <Copy /> Copy URL
              </Button>
              <Button size="sm" variant="outline" asChild>
                <a href={item.url} target="_blank" rel="noopener">Open</a>
              </Button>
              {view === "active" && (
                <>
                  <input
                    ref={replaceInput}
                    type="file"
                    hidden
                    accept={item.kind === "IMAGE" ? "image/jpeg,image/png,image/webp,image/avif,image/gif" : "application/pdf"}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const res = await uploadFile(file, item.id);
                      if (res.ok) {
                        toast({ tone: "success", message: "File replaced everywhere it is used." });
                        router.refresh();
                        onClose();
                      } else toast({ tone: "error", message: res.error.message });
                    }}
                  />
                  <Button size="sm" variant="outline" onClick={() => replaceInput.current?.click()}>
                    <RefreshCw /> Replace
                  </Button>
                </>
              )}
            </div>
            <div className="rounded-sm border border-line p-3 text-xs">
              <p className="mb-1 font-medium text-silver">Used in</p>
              {usage === null ? <p className="text-muted">Checking…</p> : usage.total === 0 ? <p className="text-muted">Not used anywhere.</p> : <ul className="list-inside list-disc text-muted">{usage.places.map((p) => <li key={p}>{p}</li>)}</ul>}
            </div>
          </div>

          {view === "active" ? (
            <form
              noValidate
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  const res = await updateMediaAction({ id: item.id, ...form });
                  if (res.ok) {
                    setErrors({});
                    toast({ tone: "success", message: "Details saved." });
                    router.refresh();
                  } else {
                    setErrors(res.error.fieldErrors ?? {});
                    toast({ tone: "error", message: res.error.message });
                  }
                });
              }}
            >
              <Field label="Filename" htmlFor="md-filename" error={errors.filename}>
                <Input {...fieldAria("md-filename", errors.filename)} value={form.filename} onChange={(e) => setForm({ ...form, filename: e.target.value })} />
              </Field>
              <Field label="Title" htmlFor="md-title" error={errors.title}>
                <Input {...fieldAria("md-title", errors.title)} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </Field>
              {item.kind === "IMAGE" && (
                <Field label="Alternative text" htmlFor="md-alt" hint="Describe the image for people using screen readers. Leave empty only for purely decorative images." error={errors.alt}>
                  <Textarea {...fieldAria("md-alt", errors.alt, "x")} rows={3} value={form.alt} onChange={(e) => setForm({ ...form, alt: e.target.value })} />
                </Field>
              )}
              <div className="mt-auto flex flex-wrap justify-between gap-2 border-t border-line pt-4">
                <Button type="button" variant="danger" size="sm" disabled={!usage || usage.total > 0} title={usage && usage.total > 0 ? "Remove it from where it is used first" : undefined} onClick={() => setConfirm("trash")}>
                  <Trash2 /> Move to trash
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={pending}>
                  Save details
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted">This file is in the trash and not served publicly.</p>
              <Button variant="outline" size="sm" onClick={() => run(() => restoreMediaAction({ id: item.id }), "Restored.", true)} loading={pending}>
                <RotateCcw /> Restore
              </Button>
              {canPurge && (
                <Button variant="danger" size="sm" onClick={() => setConfirm("purge")}>
                  <ImageOff /> Delete permanently
                </Button>
              )}
            </div>
          )}
        </div>
        <ConfirmDialog
          open={confirm !== null}
          onOpenChange={(o) => !o && setConfirm(null)}
          title={confirm === "purge" ? "Delete file permanently?" : "Move to trash?"}
          description={confirm === "purge" ? "The file is removed from storage. This cannot be undone." : "The file stops being served and can be restored from the trash."}
          confirmLabel={confirm === "purge" ? "Delete permanently" : "Move to trash"}
          destructive
          loading={pending}
          onConfirm={() => {
            const c = confirm;
            setConfirm(null);
            if (c === "purge") run(() => purgeMediaAction({ id: item.id }), "Deleted permanently.", true);
            else run(() => trashMediaAction({ id: item.id }), "Moved to trash.", true);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
