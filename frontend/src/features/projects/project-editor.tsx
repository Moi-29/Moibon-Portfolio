
import * as React from "react";
import Image from "@/components/ui/image";
import { Link } from "@/lib/router";
import { useRouter } from "@/lib/router";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect, Textarea, fieldAria } from "@/components/ui/field";
import { Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/feedback";
import { BlockEditor, cleanBlocks } from "@/components/console/block-editor";
import { MediaField, MediaPickerDialog, type PickedMedia } from "@/components/console/media-picker";
import { useUnsavedGuard } from "@/components/console/controls";
import { saveProject } from "@/api/projects";
import { CASE_STUDY_FIELDS, type CaseStudyKey } from "@/lib/validation/project";
import type { Block } from "@/lib/content/blocks";
import type { FieldErrors } from "@shared/result";
import { cn, slugify } from "@/lib/utils";

type Preview = { url: string; filename: string; kind: "IMAGE" | "DOCUMENT" };

export type ProjectFormValues = {
  title: string;
  slug: string;
  summary: string;
  status: "DRAFT" | "PUBLISHED";
  state: "IN_PROGRESS" | "LIVE" | "MAINTAINED" | "ARCHIVED" | "CONCEPT";
  featured: boolean;
  year: number | string;
  role: string;
  client: string;
  liveUrl: string;
  repoUrl: string;
  categoryId: string;
  coverId: string;
  technologyIds: string[];
  gallery: { mediaId: string; caption: string }[];
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  noIndex: boolean;
} & Record<CaseStudyKey, Block[]>;

export const EMPTY_PROJECT: ProjectFormValues = {
  title: "",
  slug: "",
  summary: "",
  status: "DRAFT",
  state: "LIVE",
  featured: false,
  year: "",
  role: "",
  client: "",
  liveUrl: "",
  repoUrl: "",
  categoryId: "",
  coverId: "",
  technologyIds: [],
  gallery: [],
  seoTitle: "",
  seoDescription: "",
  canonicalUrl: "",
  noIndex: false,
  overview: [],
  problem: [],
  objectives: [],
  architecture: [],
  decisions: [],
  implementation: [],
  features: [],
  challenges: [],
  outcomes: [],
};

const STATES = [
  { value: "LIVE", label: "Live" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "MAINTAINED", label: "Maintained" },
  { value: "ARCHIVED", label: "Archived" },
  { value: "CONCEPT", label: "Concept" },
];

const TAB_FIELDS: Record<string, string[]> = {
  basics: ["title", "slug", "summary", "state", "year", "role", "client", "categoryId", "technologyIds"],
  links: ["liveUrl", "repoUrl", "seoTitle", "seoDescription", "canonicalUrl"],
};

export function ProjectEditor({
  projectId,
  initial,
  previews: initialPreviews,
  options,
}: {
  projectId?: string;
  initial: ProjectFormValues;
  previews: Record<string, Preview>;
  options: { categories: { value: string; label: string }[]; skills: { value: string; label: string; group: string }[] };
}) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = React.useState<ProjectFormValues>(initial);
  const [saved, setSaved] = React.useState<ProjectFormValues>(initial);
  const [previews, setPreviews] = React.useState(initialPreviews);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [tab, setTab] = React.useState("basics");
  const [galleryPicker, setGalleryPicker] = React.useState(false);
  const [techFilter, setTechFilter] = React.useState("");
  const [pending, start] = React.useTransition();
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  useUnsavedGuard(dirty);

  const set = <K extends keyof ProjectFormValues>(k: K, v: ProjectFormValues[K]) => setValues((p) => ({ ...p, [k]: v }));
  const addPreview = (m: PickedMedia) => setPreviews((p) => ({ ...p, [m.id]: { url: m.url, filename: m.filename, kind: m.kind } }));
  const err = (k: string) => errors[k];

  function submit(status: "DRAFT" | "PUBLISHED") {
    const payload = {
      ...values,
      status,
      year: values.year === "" ? null : Number(values.year),
      ...Object.fromEntries(CASE_STUDY_FIELDS.map((f) => [f.key, cleanBlocks(values[f.key])])),
    };
    start(async () => {
      const res = await saveProject({ id: projectId, values: payload });
      if (!res.ok) {
        const fe = res.error.fieldErrors ?? {};
        setErrors(fe);
        const firstTab = Object.entries(TAB_FIELDS).find(([, f]) => f.some((x) => fe[x]))?.[0] ?? (Object.keys(fe).some((k) => CASE_STUDY_FIELDS.some((c) => k.startsWith(c.key))) ? "case" : null);
        if (firstTab) setTab(firstTab);
        toast({ tone: "error", message: res.error.message });
        return;
      }
      setErrors({});
      const next = { ...values, status, slug: res.data.slug };
      setValues(next);
      setSaved(next);
      toast({ tone: "success", message: status === "PUBLISHED" ? (initial.status === "PUBLISHED" ? "Published changes are live." : "Project published.") : "Draft saved." });
      if (!projectId) router.replace(`/admin/projects/${res.data.id}`);
      else router.refresh();
    });
  }

  const groupedSkills = React.useMemo(() => {
    const filtered = options.skills.filter((s) => s.label.toLowerCase().includes(techFilter.toLowerCase()));
    return filtered.reduce<Record<string, typeof filtered>>((acc, s) => ((acc[s.group] ??= []).push(s), acc), {});
  }, [options.skills, techFilter]);

  return (
    <div className="flex flex-col gap-6">
      {/* Action bar */}
      <div className="sticky top-14 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-obsidian/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="truncate text-lg font-semibold text-ivory">{values.title || "Untitled project"}</h1>
          <Badge tone={saved.status === "PUBLISHED" ? "success" : "neutral"}>{saved.status === "PUBLISHED" ? "Published" : "Draft"}</Badge>
          {dirty && <span className="text-xs text-amber">Unsaved changes</span>}
        </div>
        <div className="flex items-center gap-2">
          {projectId && saved.status === "PUBLISHED" && (
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/projects/${saved.slug}`} target="_blank">
                <ExternalLink /> View
              </Link>
            </Button>
          )}
          {saved.status === "PUBLISHED" ? (
            <>
              <Button variant="outline" size="sm" onClick={() => submit("DRAFT")} loading={pending} title="Save and take offline">
                Unpublish
              </Button>
              <Button variant="primary" size="sm" onClick={() => submit("PUBLISHED")} loading={pending}>
                Update live
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={() => submit("DRAFT")} loading={pending}>
                Save draft
              </Button>
              <Button variant="primary" size="sm" onClick={() => submit("PUBLISHED")} loading={pending}>
                Publish
              </Button>
            </>
          )}
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="basics">Basics</TabsTrigger>
          <TabsTrigger value="case">Case study</TabsTrigger>
          <TabsTrigger value="media">Media</TabsTrigger>
          <TabsTrigger value="links">Links & SEO</TabsTrigger>
        </TabsList>

        <TabsContent value="basics" forceMount className="data-[state=inactive]:hidden">
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
              <Field label="Title" htmlFor="p-title" required error={err("title")} className="sm:col-span-2">
                <Input {...fieldAria("p-title", err("title"))} value={values.title} onChange={(e) => set("title", e.target.value)} />
              </Field>
              <Field label="Slug" htmlFor="p-slug" hint={`URL: /projects/${values.slug || slugify(values.title) || "…"}`} error={err("slug")} className="sm:col-span-2">
                <Input {...fieldAria("p-slug", err("slug"), "x")} value={values.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} placeholder={slugify(values.title)} />
              </Field>
              <Field label="Summary" htmlFor="p-summary" required hint="One or two sentences shown in project lists." error={err("summary")} className="sm:col-span-2">
                <Textarea {...fieldAria("p-summary", err("summary"), "x")} rows={3} value={values.summary} onChange={(e) => set("summary", e.target.value)} maxLength={400} />
              </Field>
              <Field label="Project status" htmlFor="p-state">
                <NativeSelect id="p-state" value={values.state} onChange={(e) => set("state", e.target.value as ProjectFormValues["state"])}>
                  {STATES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Year" htmlFor="p-year" error={err("year")}>
                <Input {...fieldAria("p-year", err("year"))} type="number" min={1990} max={2100} value={values.year} onChange={(e) => set("year", e.target.value)} />
              </Field>
              <Field label="Your role" htmlFor="p-role">
                <Input id="p-role" value={values.role} onChange={(e) => set("role", e.target.value)} placeholder="e.g. Full-stack developer" />
              </Field>
              <Field label="Client / organization" htmlFor="p-client">
                <Input id="p-client" value={values.client} onChange={(e) => set("client", e.target.value)} />
              </Field>
              <Field label="Category" htmlFor="p-category" hint={options.categories.length ? undefined : "Create categories under Projects → Categories."}>
                <NativeSelect {...fieldAria("p-category", undefined, options.categories.length ? undefined : "x")} value={values.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                  <option value="">— None —</option>
                  {options.categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </NativeSelect>
              </Field>
              <label htmlFor="p-featured" className="flex items-center justify-between gap-3 self-end rounded-sm border border-line px-3 py-2.5">
                <span className="text-[13px] text-silver">Feature on the home page</span>
                <Switch id="p-featured" checked={values.featured} onCheckedChange={(v) => set("featured", v)} />
              </label>
            </div>
            <div className="rounded-md border border-line p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[13px] font-medium text-silver">Technologies</p>
                <span className="font-mono text-[11px] text-muted">{values.technologyIds.length} selected</span>
              </div>
              {options.skills.length === 0 ? (
                <p className="text-xs text-muted">
                  No skills yet. <Link href="/admin/skills" className="text-amber underline underline-offset-2">Add skills</Link> — they double as the technology list.
                </p>
              ) : (
                <>
                  <Input aria-label="Filter technologies" placeholder="Filter…" value={techFilter} onChange={(e) => setTechFilter(e.target.value)} className="mb-3 h-8" />
                  <div className="flex max-h-80 flex-col gap-3 overflow-y-auto">
                    {Object.entries(groupedSkills).map(([group, skills]) => (
                      <fieldset key={group}>
                        <legend className="mb-1.5 text-[11px] uppercase tracking-wider text-muted">{group}</legend>
                        <div className="flex flex-wrap gap-1.5">
                          {skills.map((s) => {
                            const on = values.technologyIds.includes(s.value);
                            return (
                              <button
                                key={s.value}
                                type="button"
                                aria-pressed={on}
                                onClick={() => set("technologyIds", on ? values.technologyIds.filter((x) => x !== s.value) : [...values.technologyIds, s.value])}
                                className={cn("rounded-full border px-2.5 py-1 text-xs transition-colors", on ? "border-amber/60 bg-amber/10 text-amber" : "border-line-strong text-silver hover:border-ivory/30")}
                              >
                                {s.label}
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="case" forceMount className="data-[state=inactive]:hidden">
          <p className="mb-5 max-w-2xl text-sm text-muted">Fill in the sections that apply. Empty sections are hidden on the public case study. Formatting: **bold**, *italic*, `code`, [link](https://…).</p>
          <div className="flex flex-col gap-8">
            {CASE_STUDY_FIELDS.map((f) => (
              <section key={f.key} className="grid gap-3 lg:grid-cols-[14rem_1fr]">
                <div>
                  <h3 className="text-sm font-medium text-ivory">{f.label}</h3>
                  <p className="mt-1 text-xs text-muted">{f.hint}</p>
                </div>
                <BlockEditor id={`cs-${f.key}`} label={f.label} value={values[f.key]} onChange={(b) => set(f.key, b)} previews={previews} onPreview={addPreview} />
              </section>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="media" forceMount className="data-[state=inactive]:hidden">
          <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
            <div>
              <h3 className="mb-1 text-sm font-medium text-ivory">Cover image</h3>
              <p className="mb-3 text-xs text-muted">Shown in lists and at the top of the case study. Without one, a generated signal plate is used.</p>
              <MediaField id="p-cover" accept="image" value={values.coverId || null} preview={values.coverId ? (previews[values.coverId] ?? null) : null} onChange={(id, m) => { if (m) addPreview(m); set("coverId", id ?? ""); }} />
            </div>
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-ivory">Gallery</h3>
                  <p className="text-xs text-muted">Screenshots and captures, in display order.</p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => setGalleryPicker(true)}>
                  <Plus /> Add image
                </Button>
              </div>
              {values.gallery.length === 0 ? (
                <p className="rounded-sm border border-dashed border-line-strong px-4 py-8 text-center text-xs text-muted">No gallery images.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {values.gallery.map((g, i) => (
                    <li key={g.mediaId} className="flex items-center gap-3 rounded-sm border border-line p-2">
                      <span className="relative size-14 shrink-0 overflow-hidden rounded-xs bg-surface">
                        {previews[g.mediaId] && <Image src={previews[g.mediaId]!.url} alt="" fill sizes="56px" className="object-cover" />}
                      </span>
                      <Input aria-label={`Caption for image ${i + 1}`} placeholder="Caption (optional)" value={g.caption} onChange={(e) => set("gallery", values.gallery.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))} />
                      <div className="flex shrink-0">
                        <Button type="button" variant="ghost" size="icon-sm" disabled={i === 0} aria-label="Move up" onClick={() => { const n = [...values.gallery]; [n[i - 1], n[i]] = [n[i]!, n[i - 1]!]; set("gallery", n); }}><ArrowUp /></Button>
                        <Button type="button" variant="ghost" size="icon-sm" disabled={i === values.gallery.length - 1} aria-label="Move down" onClick={() => { const n = [...values.gallery]; [n[i + 1], n[i]] = [n[i]!, n[i + 1]!]; set("gallery", n); }}><ArrowDown /></Button>
                        <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove from gallery" onClick={() => set("gallery", values.gallery.filter((_, j) => j !== i))}><Trash2 /></Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <MediaPickerDialog
                open={galleryPicker}
                onOpenChange={setGalleryPicker}
                accept="image"
                onPick={(m) => {
                  addPreview(m);
                  if (!values.gallery.some((g) => g.mediaId === m.id)) set("gallery", [...values.gallery, { mediaId: m.id, caption: "" }]);
                }}
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="links" forceMount className="data-[state=inactive]:hidden">
          <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
            <Field label="Live URL" htmlFor="p-live" error={err("liveUrl")}>
              <Input {...fieldAria("p-live", err("liveUrl"))} type="url" value={values.liveUrl} onChange={(e) => set("liveUrl", e.target.value)} placeholder="https://" />
            </Field>
            <Field label="Repository URL" htmlFor="p-repo" error={err("repoUrl")}>
              <Input {...fieldAria("p-repo", err("repoUrl"))} type="url" value={values.repoUrl} onChange={(e) => set("repoUrl", e.target.value)} placeholder="https://github.com/…" />
            </Field>
            <div className="border-t border-line pt-4 sm:col-span-2">
              <h3 className="text-sm font-medium text-ivory">Search & sharing</h3>
              <p className="text-xs text-muted">Leave empty to use the title and summary.</p>
            </div>
            <Field label="SEO title" htmlFor="p-seo-title" hint={`${values.seoTitle.length}/70`} error={err("seoTitle")} className="sm:col-span-2">
              <Input {...fieldAria("p-seo-title", err("seoTitle"), "x")} maxLength={70} value={values.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} placeholder={values.title} />
            </Field>
            <Field label="SEO description" htmlFor="p-seo-desc" hint={`${values.seoDescription.length}/170`} error={err("seoDescription")} className="sm:col-span-2">
              <Textarea {...fieldAria("p-seo-desc", err("seoDescription"), "x")} maxLength={170} rows={3} value={values.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} placeholder={values.summary} />
            </Field>
            <Field label="Canonical URL" htmlFor="p-canonical" hint="Only if this case study is published elsewhere first." error={err("canonicalUrl")} className="sm:col-span-2">
              <Input {...fieldAria("p-canonical", err("canonicalUrl"), "x")} type="url" value={values.canonicalUrl} onChange={(e) => set("canonicalUrl", e.target.value)} />
            </Field>
            <label htmlFor="p-noindex" className="flex items-center justify-between gap-3 rounded-sm border border-line px-3 py-2.5 sm:col-span-2">
              <span className="text-[13px] text-silver">Hide from search engines (noindex)</span>
              <Switch id="p-noindex" checked={values.noIndex} onCheckedChange={(v) => set("noIndex", v)} />
            </label>
          </div>
        </TabsContent>
      </Tabs>
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="flex items-center gap-2 text-sm text-danger">
          <X className="size-4" /> Some fields need attention: {Object.keys(errors).join(", ")}.
        </p>
      )}
    </div>
  );
}
