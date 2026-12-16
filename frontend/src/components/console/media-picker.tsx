
import * as React from "react";
import Image from "@/components/ui/image";
import { FileText, ImagePlus, Loader2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/primitives";
import { listMediaAction } from "@/api/media";
import { API_URL } from "@/api/http";
import { cn } from "@/lib/utils";

export type PickedMedia = { id: string; url: string; filename: string; alt: string | null; kind: "IMAGE" | "DOCUMENT"; width: number | null; height: number | null; mimeType: string };

type UploadResult = { ok: true; data: { asset: PickedMedia; duplicate: boolean } } | { ok: false; error: { message: string } };

/** Upload through the authenticated route handler. */
export async function uploadFile(file: File, replaceId?: string): Promise<UploadResult> {
  const fd = new FormData();
  fd.append("file", file);
  if (replaceId) fd.append("replaceId", replaceId);
  try {
    const res = await fetch(`${API_URL}/api/admin/media/upload`, { method: "POST", body: fd, credentials: "include" });
    return (await res.json()) as UploadResult;
  } catch {
    return { ok: false, error: { message: "Upload failed — check your connection and try again." } };
  }
}

export function MediaPickerDialog({
  open,
  onOpenChange,
  accept,
  onPick,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  accept: "image" | "any";
  onPick: (m: PickedMedia) => void;
}) {
  const [items, setItems] = React.useState<PickedMedia[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    const res = await listMediaAction({ q: q || undefined, kind: accept === "image" ? "IMAGE" : undefined });
    setLoading(false);
    if (res.ok) setItems(res.data.rows as PickedMedia[]);
    else setError(res.error.message);
  }, [q, accept]);

  React.useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(load, 200);
    return () => window.clearTimeout(t);
  }, [open, load]);

  async function onFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    const res = await uploadFile(file);
    setUploading(false);
    if (!res.ok) return setError(res.error.message);
    if (accept === "image" && res.data.asset.kind !== "IMAGE") return setError("Please choose an image.");
    onPick(res.data.asset);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Choose media" description="Pick an existing file or upload a new one." wide>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by filename or alt text" aria-label="Search media" className="h-8 flex-1 rounded-sm border border-line-strong bg-obsidian/60 px-3 text-[13px] text-ivory placeholder:text-muted/70 focus-visible:border-amber/70 focus-visible:outline-none" />
          <input ref={inputRef} type="file" hidden accept={accept === "image" ? "image/jpeg,image/png,image/webp,image/avif,image/gif" : "image/jpeg,image/png,image/webp,image/avif,image/gif,application/pdf"} onChange={(e) => onFiles(e.target.files)} />
          <Button size="sm" variant="primary" onClick={() => inputRef.current?.click()} loading={uploading}>
            <Upload /> Upload
          </Button>
        </div>
        {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
        {loading ? (
          <div className="grid place-items-center py-16 text-muted"><Loader2 className="size-5 animate-spin" /></div>
        ) : items.length === 0 ? (
          <p className="py-14 text-center text-sm text-muted">{q ? "No files match your search." : "The library is empty. Upload a file to get started."}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {items.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(m);
                    onOpenChange(false);
                  }}
                  className="group flex w-full flex-col gap-1.5 rounded-sm border border-line p-1.5 text-left hover:border-amber/60 focus-visible:border-amber"
                >
                  <span className="relative block aspect-square overflow-hidden rounded-xs bg-surface">
                    {m.kind === "IMAGE" ? <Image src={m.url} alt={m.alt ?? ""} fill sizes="160px" className="object-cover" /> : <FileText className="absolute left-1/2 top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-muted" />}
                  </span>
                  <span className="truncate text-[11px] text-muted group-hover:text-ivory">{m.filename}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Form control: preview of the chosen media + choose/remove. Value is a media id. */
export function MediaField({
  id,
  value,
  preview,
  accept,
  onChange,
}: {
  id: string;
  value: string | null;
  preview: { url: string; filename: string; kind: "IMAGE" | "DOCUMENT" } | null;
  accept: "image" | "any";
  onChange: (id: string | null, media: PickedMedia | null) => void;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <div id={id} className="flex items-center gap-3">
      <div className={cn("relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-sm border border-line-strong bg-surface", !value && "border-dashed")}>
        {value && preview ? (
          preview.kind === "IMAGE" ? <Image src={preview.url} alt="" fill sizes="64px" className="object-cover" /> : <FileText className="size-6 text-muted" />
        ) : (
          <ImagePlus className="size-5 text-muted" aria-hidden />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="truncate text-xs text-muted">{value && preview ? preview.filename : "No file selected"}</span>
        <div className="flex gap-1.5">
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
            {value ? "Change" : "Choose"}
          </Button>
          {value && (
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null, null)} aria-label="Remove file">
              <X /> Remove
            </Button>
          )}
        </div>
      </div>
      <MediaPickerDialog open={open} onOpenChange={setOpen} accept={accept} onPick={(m) => onChange(m.id, m)} />
    </div>
  );
}
