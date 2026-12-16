
import * as React from "react";
import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea, fieldAria } from "@/components/ui/field";
import { Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/feedback";
import { Panel } from "@/components/console/layout";
import { BlockEditor, cleanBlocks } from "@/components/console/block-editor";
import { MediaField, type PickedMedia } from "@/components/console/media-picker";
import { useUnsavedGuard } from "@/components/console/controls";
import { saveProfileAction } from "@/api/site";
import type { Block } from "@/lib/content/blocks";
import type { FieldErrors } from "@shared/result";

type Preview = { url: string; filename: string; kind: "IMAGE" | "DOCUMENT" };

export type ProfileValues = {
  fullName: string;
  title: string;
  headline: string;
  positioning: string;
  summary: string;
  bio: Block[];
  philosophy: string;
  approach: string;
  interests: string;
  location: string;
  email: string;
  phone: string;
  showEmail: boolean;
  showPhone: boolean;
  availability: "AVAILABLE" | "SELECTIVE" | "UNAVAILABLE";
  availabilityNote: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  portraitId: string;
  cvId: string;
};

export function ProfileForm({ initial, previews: initialPreviews, exists }: { initial: ProfileValues; previews: Record<string, Preview>; exists: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = React.useState(initial);
  const [saved, setSaved] = React.useState(initial);
  const [previews, setPreviews] = React.useState(initialPreviews);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [pending, start] = React.useTransition();
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  useUnsavedGuard(dirty);

  const set = <K extends keyof ProfileValues>(k: K, v: ProfileValues[K]) => setValues((p) => ({ ...p, [k]: v }));
  const addPreview = (m: PickedMedia) => setPreviews((p) => ({ ...p, [m.id]: { url: m.url, filename: m.filename, kind: m.kind } }));
  const text = (k: keyof ProfileValues, label: string, opts: { hint?: string; required?: boolean; type?: string; placeholder?: string; className?: string } = {}) => (
    <Field label={label} htmlFor={`pr-${k}`} hint={opts.hint} error={errors[k]} required={opts.required} className={opts.className}>
      <Input {...fieldAria(`pr-${k}`, errors[k], opts.hint)} type={opts.type ?? "text"} placeholder={opts.placeholder} value={String(values[k] ?? "")} onChange={(e) => set(k, e.target.value as never)} />
    </Field>
  );
  const area = (k: keyof ProfileValues, label: string, hint?: string, rows = 3) => (
    <Field label={label} htmlFor={`pr-${k}`} hint={hint} error={errors[k]} className="sm:col-span-2">
      <Textarea {...fieldAria(`pr-${k}`, errors[k], hint)} rows={rows} value={String(values[k] ?? "")} onChange={(e) => set(k, e.target.value as never)} />
    </Field>
  );

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        const payload = { ...values, bio: cleanBlocks(values.bio), interests: values.interests.split(/[\n,]/).map((s) => s.trim()).filter(Boolean) };
        start(async () => {
          const res = await saveProfileAction({ values: payload });
          if (res.ok) {
            setErrors({});
            setSaved(values);
            toast({ tone: "success", message: "Profile saved — the public site is updated." });
            router.refresh();
          } else {
            setErrors(res.error.fieldErrors ?? {});
            toast({ tone: "error", message: res.error.message });
          }
        });
      }}
    >
      {!exists && <p className="rounded-sm border border-amber/30 bg-amber/10 px-4 py-3 text-sm text-amber">Your public site shows a “preparing” screen until this profile is saved. Start with your name and title.</p>}

      <Panel title="Identity" description="The hero of the public site.">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("fullName", "Full name", { required: true })}
          {text("title", "Professional title", { required: true, placeholder: "e.g. Full-stack Developer" })}
          {text("headline", "Headline", { hint: "One line under your name.", className: "sm:col-span-2" })}
          {area("positioning", "Positioning statement", "What you do and for whom, in a sentence or two.")}
          {text("location", "Location")}
          <Field label="Availability" htmlFor="pr-availability">
            <NativeSelect id="pr-availability" value={values.availability} onChange={(e) => set("availability", e.target.value as ProfileValues["availability"])}>
              <option value="AVAILABLE">Open to new work</option>
              <option value="SELECTIVE">Selectively available</option>
              <option value="UNAVAILABLE">Not taking new work</option>
            </NativeSelect>
          </Field>
          {text("availabilityNote", "Availability note", { hint: "Optional — replaces the standard availability label.", className: "sm:col-span-2" })}
        </div>
      </Panel>

      <Panel title="Calls to action" description="Buttons in the hero. Leave both fields empty to hide a button.">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("primaryCtaLabel", "Primary label", { placeholder: "View projects" })}
          {text("primaryCtaHref", "Primary link", { placeholder: "/projects" })}
          {text("secondaryCtaLabel", "Secondary label", { placeholder: "Get in touch" })}
          {text("secondaryCtaHref", "Secondary link", { placeholder: "/contact" })}
        </div>
      </Panel>

      <Panel title="About" description="The About channel and page.">
        <div className="grid gap-4 sm:grid-cols-2">
          {area("summary", "Introduction", "A short editorial introduction shown prominently.", 3)}
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-[13px] font-medium text-silver">Biography</p>
            <BlockEditor id="pr-bio" label="Biography" value={values.bio} onChange={(b) => set("bio", b)} previews={previews} onPreview={addPreview} />
          </div>
          {area("philosophy", "Professional philosophy")}
          {area("approach", "Development approach")}
          {area("interests", "Professional interests", "Comma or line separated.", 2)}
          <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
            <Field label="Portrait" htmlFor="pr-portrait" error={errors.portraitId}>
              <MediaField id="pr-portrait" accept="image" value={values.portraitId || null} preview={values.portraitId ? (previews[values.portraitId] ?? null) : null} onChange={(id, m) => { if (m) addPreview(m); set("portraitId", id ?? ""); }} />
            </Field>
            <Field label="CV (PDF)" htmlFor="pr-cv" error={errors.cvId} hint="Shown as “Download CV” on the About page.">
              <MediaField id="pr-cv" accept="any" value={values.cvId || null} preview={values.cvId ? (previews[values.cvId] ?? null) : null} onChange={(id, m) => { if (m) addPreview(m); set("cvId", id ?? ""); }} />
            </Field>
          </div>
        </div>
      </Panel>

      <Panel title="Contact details" description="Shown in the footer and on the contact page only when enabled.">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("email", "Public email", { type: "email" })}
          {text("phone", "Phone")}
          <label htmlFor="pr-showEmail" className="flex items-center justify-between rounded-sm border border-line px-3 py-2.5">
            <span className="text-[13px] text-silver">Show email publicly</span>
            <Switch id="pr-showEmail" checked={values.showEmail} onCheckedChange={(v) => set("showEmail", v)} />
          </label>
          <label htmlFor="pr-showPhone" className="flex items-center justify-between rounded-sm border border-line px-3 py-2.5">
            <span className="text-[13px] text-silver">Show phone publicly</span>
            <Switch id="pr-showPhone" checked={values.showPhone} onCheckedChange={(v) => set("showPhone", v)} />
          </label>
        </div>
      </Panel>

      <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t border-line bg-obsidian/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {dirty && <span className="text-xs text-amber">Unsaved changes</span>}
        <Button type="submit" variant="primary" loading={pending} disabled={!dirty && exists}>
          Save profile
        </Button>
      </div>
    </form>
  );
}
