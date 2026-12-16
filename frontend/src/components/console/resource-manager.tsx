
import * as React from "react";
import { useRouter } from "@/lib/router";
import { ArrowDown, ArrowUp, Award, BadgeCheck, Briefcase, Eye, EyeOff, GraduationCap, Layers, Link2, MessageSquareQuote, MoreHorizontal, Pencil, Plus, RotateCcw, Shapes, Sparkles, Trash2, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea, fieldAria } from "@/components/ui/field";
import { ConfirmDialog, Dialog, DialogContent, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, Switch } from "@/components/ui/primitives";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/feedback";
import { EmptyState, tableClass } from "./layout";
import { FilterTabs, SearchBox, useUnsavedGuard } from "./controls";
import { MediaField } from "./media-picker";
import { RESOURCES, type FieldDef, type ResourceKey } from "@/features/resources/definitions";
import { removeResource, reorderResource, restoreResourceAction, saveResource, toggleResourceVisibility } from "@/api/resources";
import { cn, formatMonthYear } from "@/lib/utils";
import type { FieldErrors } from "@shared/result";

export type ResourceRow = Record<string, unknown> & { id: string };
/** Icons are referenced by name: components cannot cross the server → client boundary. */
const ICONS = { award: Award, badge: BadgeCheck, briefcase: Briefcase, graduation: GraduationCap, layers: Layers, link: Link2, quote: MessageSquareQuote, shapes: Shapes, sparkles: Sparkles, wrench: Wrench } as const;
export type ResourceIcon = keyof typeof ICONS;

type MediaPreview = { url: string; filename: string; kind: "IMAGE" | "DOCUMENT" };

type Props = {
  resource: ResourceKey;
  rows: ResourceRow[];
  view: "active" | "trash";
  total: number;
  relationOptions?: Record<string, { value: string; label: string }[]>;
  mediaPreviews?: Record<string, MediaPreview>;
  icon: ResourceIcon;
  canPurge: boolean;
  compact?: boolean;
};

const toDateInput = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === "string" && v ? v.slice(0, 10) : "");

function initialValues(fields: FieldDef[], row?: ResourceRow): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = row?.[f.name];
    switch (f.kind) {
      case "switch":
        out[f.name] = row ? Boolean(v) : f.name === "visible";
        break;
      case "date":
        out[f.name] = toDateInput(v);
        break;
      case "tags":
        out[f.name] = Array.isArray(v) ? (v as string[]).join("\n") : "";
        break;
      case "number":
        out[f.name] = v == null ? "" : String(v);
        break;
      case "select":
        out[f.name] = (v as string | undefined) ?? f.options[0]?.value ?? "";
        break;
      default:
        out[f.name] = (v as string | null | undefined) ?? "";
    }
  }
  return out;
}

function toPayload(fields: FieldDef[], values: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = values[f.name];
    if (f.kind === "tags") out[f.name] = String(v ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
    else if (f.kind === "media" || f.kind === "relation") out[f.name] = v || null;
    else out[f.name] = v;
  }
  return out;
}

function cellValue(row: ResourceRow, name: string, format?: string) {
  const v = row[name];
  if (format === "month") return v ? formatMonthYear(v as Date) : <span className="text-muted">—</span>;
  if (format === "date") return v ? (v as Date).toLocaleDateString() : "—";
  if (format === "status") return <Badge tone={v === "PUBLISHED" ? "success" : "neutral"}>{v === "PUBLISHED" ? "Published" : "Draft"}</Badge>;
  if (format === "relation") return (v as { name?: string } | null)?.name ?? <span className="text-muted">—</span>;
  if (format === "tags") return Array.isArray(v) && v.length ? `${v.length} item${v.length === 1 ? "" : "s"}` : "—";
  if (v == null || v === "") return <span className="text-muted">—</span>;
  return <span className="line-clamp-1 max-w-[22rem]">{String(v)}</span>;
}

/** One implementation of list + create/edit + visibility + order + trash for every simple entity. */
export function ResourceManager({ resource, rows, view, total, relationOptions = {}, mediaPreviews = {}, icon, canPurge, compact }: Props) {
  const def = RESOURCES[resource];
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = React.useState<ResourceRow | "new" | null>(null);
  const [confirm, setConfirm] = React.useState<{ row: ResourceRow; permanent: boolean } | null>(null);
  const [pending, start] = React.useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: { message: string } }>, success: string) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast({ tone: "success", message: success });
        router.refresh();
      } else toast({ tone: "error", message: res.error?.message ?? "Something went wrong." });
    });

  const isVisible = (row: ResourceRow) => (def.visibility === "status" ? row.status === "PUBLISHED" : def.visibility === "visible" ? Boolean(row.visible) : true);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox placeholder={`Search ${def.label.toLowerCase()}`} />
          {def.softDelete && (
            <FilterTabs
              param="view"
              value={view}
              options={[
                { value: "active", label: "Active" },
                { value: "trash", label: "Trash" },
              ]}
            />
          )}
        </div>
        {view === "active" && (
          <Button variant="primary" size="sm" onClick={() => setEditing("new")}>
            <Plus /> New {def.singular}
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={ICONS[icon]}
          title={view === "trash" ? "Trash is empty" : `No ${def.label.toLowerCase()} yet`}
          message={view === "trash" ? "Deleted records appear here and can be restored." : def.emptyMessage}
          action={
            view === "active" && (
              <Button variant="primary" size="sm" onClick={() => setEditing("new")}>
                <Plus /> Add {def.singular}
              </Button>
            )
          }
        />
      ) : (
        <div className={tableClass.wrap}>
          <table className={cn(tableClass.table, compact && "min-w-[480px]")}>
            <thead className={tableClass.thead}>
              <tr>
                <th className={tableClass.th}>{def.fields.find((f) => f.name === def.titleField)?.label ?? "Title"}</th>
                {def.columns.map((c) => (
                  <th key={c.name} className={cn(tableClass.th, compact && "hidden md:table-cell")}>{c.label}</th>
                ))}
                {def.visibility && <th className={tableClass.th}>Visibility</th>}
                <th className={cn(tableClass.th, "w-12")}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={row.id} className={tableClass.tr}>
                  <td className={tableClass.td}>
                    <button type="button" className="text-left font-medium text-ivory hover:text-amber disabled:hover:text-ivory" onClick={() => setEditing(row)} disabled={view === "trash"}>
                      {String(row[def.titleField] ?? "Untitled")}
                    </button>
                  </td>
                  {def.columns.map((c) => (
                    <td key={c.name} className={cn(tableClass.td, compact && "hidden md:table-cell")}>{cellValue(row, c.name, c.format)}</td>
                  ))}
                  {def.visibility && (
                    <td className={tableClass.td}>
                      {view === "trash" ? (
                        <Badge tone="danger">In trash</Badge>
                      ) : (
                        <Switch
                          checked={isVisible(row)}
                          disabled={pending}
                          onCheckedChange={(v) => run(() => toggleResourceVisibility({ key: resource, id: row.id, visible: v }), v ? "Now visible on the site." : "Hidden from the site.")}
                          aria-label={`${isVisible(row) ? "Hide" : "Show"} ${String(row[def.titleField])}`}
                        />
                      )}
                    </td>
                  )}
                  <td className={tableClass.td}>
                    <Menu>
                      <MenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${String(row[def.titleField])}`}>
                          <MoreHorizontal />
                        </Button>
                      </MenuTrigger>
                      <MenuContent>
                        {view === "active" ? (
                          <>
                            <MenuItem onSelect={() => setEditing(row)}>
                              <Pencil /> Edit
                            </MenuItem>
                            {def.visibility && (
                              <MenuItem onSelect={() => run(() => toggleResourceVisibility({ key: resource, id: row.id, visible: !isVisible(row) }), isVisible(row) ? "Hidden from the site." : "Now visible on the site.")}>
                                {isVisible(row) ? <EyeOff /> : <Eye />} {isVisible(row) ? "Hide" : "Show"}
                              </MenuItem>
                            )}
                            {def.orderable && (
                              <>
                                <MenuItem disabled={idx === 0} onSelect={() => run(() => reorderResource({ key: resource, id: row.id, direction: "up" }), "Moved up.")}>
                                  <ArrowUp /> Move up
                                </MenuItem>
                                <MenuItem disabled={idx === rows.length - 1} onSelect={() => run(() => reorderResource({ key: resource, id: row.id, direction: "down" }), "Moved down.")}>
                                  <ArrowDown /> Move down
                                </MenuItem>
                              </>
                            )}
                            <MenuSeparator />
                            <MenuItem destructive onSelect={() => setConfirm({ row, permanent: !def.softDelete })}>
                              <Trash2 /> {def.softDelete ? "Move to trash" : "Delete"}
                            </MenuItem>
                          </>
                        ) : (
                          <>
                            <MenuItem onSelect={() => run(() => restoreResourceAction({ key: resource, id: row.id }), "Restored.")}>
                              <RotateCcw /> Restore
                            </MenuItem>
                            {canPurge && (
                              <MenuItem destructive onSelect={() => setConfirm({ row, permanent: true })}>
                                <Trash2 /> Delete permanently
                              </MenuItem>
                            )}
                          </>
                        )}
                      </MenuContent>
                    </Menu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > rows.length && <p className="text-xs text-muted">Showing {rows.length} of {total}. Refine your search to find more.</p>}

      {editing && (
        <ResourceForm
          resource={resource}
          row={editing === "new" ? undefined : editing}
          relationOptions={relationOptions}
          mediaPreviews={mediaPreviews}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm?.permanent ? "Delete permanently?" : "Move to trash?"}
        description={
          confirm?.permanent
            ? `“${String(confirm?.row[def.titleField] ?? "")}” will be deleted permanently. This cannot be undone.`
            : `“${String(confirm?.row[def.titleField] ?? "")}” will be hidden from the site and moved to the trash, where it can be restored.`
        }
        confirmLabel={confirm?.permanent ? "Delete permanently" : "Move to trash"}
        destructive
        loading={pending}
        onConfirm={() => {
          if (!confirm) return;
          const { row, permanent } = confirm;
          setConfirm(null);
          run(() => removeResource({ key: resource, id: row.id, permanent }), permanent ? "Deleted." : "Moved to trash.");
        }}
      />
    </div>
  );
}

function ResourceForm({
  resource,
  row,
  relationOptions,
  mediaPreviews,
  onClose,
  onSaved,
}: {
  resource: ResourceKey;
  row?: ResourceRow;
  relationOptions: Record<string, { value: string; label: string }[]>;
  mediaPreviews: Record<string, MediaPreview>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const def = RESOURCES[resource];
  const toast = useToast();
  const initial = React.useMemo(() => initialValues(def.fields, row), [def.fields, row]);
  const [values, setValues] = React.useState(initial);
  const [previews, setPreviews] = React.useState(mediaPreviews);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  useUnsavedGuard(dirty);

  const set = (name: string, v: unknown) => setValues((p) => ({ ...p, [name]: v }));

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o && (!dirty || window.confirm("Discard unsaved changes?"))) onClose();
      }}
    >
      <DialogContent title={row ? `Edit ${def.singular}` : `New ${def.singular}`} description={def.description} wide>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setFormError(null);
            start(async () => {
              const res = await saveResource({ key: resource, id: row?.id, values: toPayload(def.fields, values) });
              if (res.ok) {
                toast({ tone: "success", message: row ? "Changes saved." : `${def.singular[0]!.toUpperCase()}${def.singular.slice(1)} created.` });
                onSaved();
              } else {
                setErrors(res.error.fieldErrors ?? {});
                setFormError(res.error.message);
              }
            });
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          {formError && (
            <p role="alert" className="rounded-sm border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger sm:col-span-2">
              {formError}
            </p>
          )}
          {def.fields.map((f) => {
            const id = `${resource}-${f.name}`;
            const err = errors[f.name];
            const span = f.span === 2 || f.kind === "textarea" || f.kind === "tags" ? "sm:col-span-2" : "";
            if (f.kind === "switch")
              return (
                <label key={f.name} htmlFor={id} className={cn("flex items-center justify-between gap-4 rounded-sm border border-line px-3 py-2.5", span)}>
                  <span className="text-[13px] text-silver">{f.label}</span>
                  <Switch id={id} checked={Boolean(values[f.name])} onCheckedChange={(v) => set(f.name, v)} />
                </label>
              );
            return (
              <Field key={f.name} label={f.label} htmlFor={id} hint={f.hint} error={err} required={"required" in f ? f.required : false} className={span}>
                {f.kind === "textarea" ? (
                  <Textarea {...fieldAria(id, err, f.hint)} rows={f.rows ?? 3} value={String(values[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} />
                ) : f.kind === "tags" ? (
                  <Textarea {...fieldAria(id, err, f.hint)} rows={4} value={String(values[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} placeholder="One item per line" />
                ) : f.kind === "select" ? (
                  <NativeSelect {...fieldAria(id, err, f.hint)} value={String(values[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)}>
                    {f.options.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </NativeSelect>
                ) : f.kind === "relation" ? (
                  <NativeSelect {...fieldAria(id, err, f.hint)} value={String(values[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)}>
                    <option value="">— None —</option>
                    {(relationOptions[f.relation] ?? []).map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </NativeSelect>
                ) : f.kind === "media" ? (
                  <MediaField
                    id={id}
                    accept={f.accept}
                    value={(values[f.name] as string) || null}
                    preview={values[f.name] ? (previews[String(values[f.name])] ?? null) : null}
                    onChange={(mid, m) => {
                      set(f.name, mid ?? "");
                      if (m) setPreviews((p) => ({ ...p, [m.id]: { url: m.url, filename: m.filename, kind: m.kind } }));
                    }}
                  />
                ) : (
                  <Input
                    {...fieldAria(id, err, f.hint)}
                    type={f.kind === "url" ? "url" : f.kind === "email" ? "email" : f.kind === "date" ? "date" : f.kind === "number" ? "number" : "text"}
                    placeholder={"placeholder" in f ? f.placeholder : undefined}
                    min={f.kind === "number" ? f.min : undefined}
                    max={f.kind === "number" ? f.max : undefined}
                    value={String(values[f.name] ?? "")}
                    onChange={(e) => set(f.name, e.target.value)}
                  />
                )}
              </Field>
            );
          })}
          <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => (!dirty || window.confirm("Discard unsaved changes?")) && onClose()}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={pending}>
              {row ? "Save changes" : `Create ${def.singular}`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
