
import * as React from "react";
import { useRouter } from "@/lib/router";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, fieldAria } from "@/components/ui/field";
import { Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/feedback";
import { Panel } from "@/components/console/layout";
import { movePageSectionAction, savePageMetaAction, savePageSectionAction } from "@/api/site";
import type { FieldErrors } from "@shared/result";
import type { PageKey } from "@/lib/content/sections";

type SectionValue = { key: string; label: string; description: string; cta: boolean; eyebrow: string; heading: string; body: string; ctaLabel: string; ctaHref: string; visible: boolean; saved: boolean };

function SectionForm({ pageKey, section, index, count, orderable }: { pageKey: PageKey; section: SectionValue; index: number; count: number; orderable: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = React.useState(section);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [pending, start] = React.useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(section);
  const id = (k: string) => `${pageKey}-${section.key}-${k}`;

  return (
    <Panel
      title={section.label}
      description={section.description}
      actions={
        <div className="flex items-center gap-1">
          {orderable && (
            <>
              <Button type="button" variant="ghost" size="icon-sm" disabled={index === 0 || pending} aria-label="Move section up" onClick={() => start(async () => { const r = await movePageSectionAction({ pageKey, sectionKey: section.key, direction: "up" }); if (r.ok) router.refresh(); else toast({ tone: "error", message: r.error.message }); })}><ArrowUp /></Button>
              <Button type="button" variant="ghost" size="icon-sm" disabled={index === count - 1 || pending} aria-label="Move section down" onClick={() => start(async () => { const r = await movePageSectionAction({ pageKey, sectionKey: section.key, direction: "down" }); if (r.ok) router.refresh(); else toast({ tone: "error", message: r.error.message }); })}><ArrowDown /></Button>
            </>
          )}
          <label className="ml-2 flex items-center gap-2 text-xs text-muted">
            Visible <Switch checked={v.visible} onCheckedChange={(visible) => setV({ ...v, visible })} aria-label={`${section.label} visible`} />
          </label>
        </div>
      }
    >
      <form
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await savePageSectionAction({ values: { pageKey, sectionKey: section.key, eyebrow: v.eyebrow, heading: v.heading, body: v.body, ctaLabel: v.ctaLabel, ctaHref: v.ctaHref, visible: v.visible } });
            if (res.ok) {
              setErrors({});
              toast({ tone: "success", message: `${section.label} saved.` });
              router.refresh();
            } else {
              setErrors(res.error.fieldErrors ?? {});
              toast({ tone: "error", message: res.error.message });
            }
          });
        }}
      >
        <Field label="Eyebrow" htmlFor={id("eyebrow")} error={errors.eyebrow}>
          <Input {...fieldAria(id("eyebrow"), errors.eyebrow)} value={v.eyebrow} onChange={(e) => setV({ ...v, eyebrow: e.target.value })} />
        </Field>
        <Field label="Heading" htmlFor={id("heading")} error={errors.heading}>
          <Input {...fieldAria(id("heading"), errors.heading)} value={v.heading} onChange={(e) => setV({ ...v, heading: e.target.value })} />
        </Field>
        <Field label="Description" htmlFor={id("body")} error={errors.body} className="sm:col-span-2">
          <Textarea {...fieldAria(id("body"), errors.body)} rows={2} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} />
        </Field>
        {section.cta && (
          <>
            <Field label="Call-to-action label" htmlFor={id("ctaLabel")} error={errors.ctaLabel}>
              <Input {...fieldAria(id("ctaLabel"), errors.ctaLabel)} value={v.ctaLabel} onChange={(e) => setV({ ...v, ctaLabel: e.target.value })} />
            </Field>
            <Field label="Call-to-action link" htmlFor={id("ctaHref")} error={errors.ctaHref}>
              <Input {...fieldAria(id("ctaHref"), errors.ctaHref)} value={v.ctaHref} onChange={(e) => setV({ ...v, ctaHref: e.target.value })} placeholder="/about" />
            </Field>
          </>
        )}
        <div className="flex items-center justify-end gap-3 sm:col-span-2">
          {!section.saved && !dirty && <span className="text-xs text-muted">Using default copy</span>}
          {dirty && <span className="text-xs text-amber">Unsaved</span>}
          <Button type="submit" size="sm" variant="primary" loading={pending} disabled={!dirty}>
            Save section
          </Button>
        </div>
      </form>
    </Panel>
  );
}

export function PageContentEditor({ pageKey, sections, meta, orderable }: { pageKey: PageKey; sections: SectionValue[]; meta: { seoTitle: string; seoDescription: string; noIndex: boolean }; orderable: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [m, setM] = React.useState(meta);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [pending, start] = React.useTransition();
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-4">
        {sections.map((s, i) => (
          <SectionForm key={`${s.key}-${s.heading}-${s.visible}-${i}`} pageKey={pageKey} section={s} index={i} count={sections.length} orderable={orderable} />
        ))}
      </div>
      <Panel title="Page metadata" description="Search engine title and description for this page." className="h-fit xl:sticky xl:top-20">
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await savePageMetaAction({ values: { pageKey, ...m } });
              if (res.ok) {
                setErrors({});
                toast({ tone: "success", message: "Page metadata saved." });
                router.refresh();
              } else {
                setErrors(res.error.fieldErrors ?? {});
                toast({ tone: "error", message: res.error.message });
              }
            });
          }}
        >
          <Field label="SEO title" htmlFor="pm-title" hint={`${m.seoTitle.length}/70 · defaults to the page name`} error={errors.seoTitle}>
            <Input {...fieldAria("pm-title", errors.seoTitle, "x")} maxLength={70} value={m.seoTitle} onChange={(e) => setM({ ...m, seoTitle: e.target.value })} />
          </Field>
          <Field label="SEO description" htmlFor="pm-desc" hint={`${m.seoDescription.length}/170 · defaults to the global description`} error={errors.seoDescription}>
            <Textarea {...fieldAria("pm-desc", errors.seoDescription, "x")} maxLength={170} rows={4} value={m.seoDescription} onChange={(e) => setM({ ...m, seoDescription: e.target.value })} />
          </Field>
          <label htmlFor="pm-noindex" className="flex items-center justify-between rounded-sm border border-line px-3 py-2.5">
            <span className="text-[13px] text-silver">Hide from search engines</span>
            <Switch id="pm-noindex" checked={m.noIndex} onCheckedChange={(noIndex) => setM({ ...m, noIndex })} />
          </label>
          <Button type="submit" variant="primary" size="sm" loading={pending}>
            Save metadata
          </Button>
        </form>
      </Panel>
    </div>
  );
}
