
import * as React from "react";
import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea, fieldAria } from "@/components/ui/field";
import { Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/feedback";
import { Panel } from "@/components/console/layout";
import { MediaField, type PickedMedia } from "@/components/console/media-picker";
import { useUnsavedGuard } from "@/components/console/controls";
import { saveSeoSettingsAction, saveSiteSettingsAction } from "@/api/site";
import { changePasswordAction } from "@/api/auth";
import type { FieldErrors } from "@shared/result";

function Toggle({ id, label, hint, checked, onChange, disabled }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label htmlFor={id} className="flex items-start justify-between gap-4 rounded-sm border border-line px-3 py-2.5">
      <span>
        <span className="block text-[13px] text-silver">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </label>
  );
}

function useSaveForm<T>(initial: T) {
  const [values, setValues] = React.useState(initial);
  const [saved, setSaved] = React.useState(initial);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  useUnsavedGuard(dirty);
  return { values, setValues, saved, setSaved, errors, setErrors, dirty, set: <K extends keyof T>(k: K, v: T[K]) => setValues((p) => ({ ...p, [k]: v })) };
}

export type SiteSettingsValues = {
  siteName: string;
  introEnabled: boolean;
  backgroundMode: "FULL" | "CALM" | "STATIC";
  customCursor: boolean;
  smoothScroll: boolean;
  contactEnabled: boolean;
  contactIntro: string;
  footerStatement: string;
  copyrightName: string;
  showArchive: boolean;
  maintenanceMode: boolean;
};

export function SiteSettingsForm({ initial, canEdit }: { initial: SiteSettingsValues; canEdit: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const f = useSaveForm(initial);
  const [pending, start] = React.useTransition();
  const { values: v, set, errors } = f;
  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveSiteSettingsAction({ values: v });
          if (res.ok) {
            f.setErrors({});
            f.setSaved(v);
            toast({ tone: "success", message: "Settings saved." });
            router.refresh();
          } else {
            f.setErrors(res.error.fieldErrors ?? {});
            toast({ tone: "error", message: res.error.message });
          }
        });
      }}
    >
      <fieldset disabled={!canEdit} className="flex flex-col gap-6">
        <Panel title="General" id="general">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Site name" htmlFor="s-name" error={errors.siteName} hint="Used when no profile name is available and in browser metadata.">
              <Input {...fieldAria("s-name", errors.siteName, "x")} value={v.siteName} onChange={(e) => set("siteName", e.target.value)} />
            </Field>
            <Field label="Copyright name" htmlFor="s-copy" error={errors.copyrightName} hint="Defaults to your profile name.">
              <Input {...fieldAria("s-copy", errors.copyrightName, "x")} value={v.copyrightName} onChange={(e) => set("copyrightName", e.target.value)} />
            </Field>
            <Field label="Footer statement" htmlFor="s-footer" error={errors.footerStatement} className="sm:col-span-2">
              <Input {...fieldAria("s-footer", errors.footerStatement)} value={v.footerStatement} onChange={(e) => set("footerStatement", e.target.value)} placeholder="A memorable closing line" />
            </Field>
          </div>
        </Panel>

        <Panel title="Appearance & motion" id="appearance" description="Visitors who prefer reduced motion always get the calm, static experience.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Background environment" htmlFor="s-bg" hint="Full: animated WebGL field and hero ribbon. Calm: lighter, slower. Static: a single still frame.">
              <NativeSelect id="s-bg" value={v.backgroundMode} onChange={(e) => set("backgroundMode", e.target.value as SiteSettingsValues["backgroundMode"])}>
                <option value="FULL">Full</option>
                <option value="CALM">Calm</option>
                <option value="STATIC">Static</option>
              </NativeSelect>
            </Field>
            <div />
            <Toggle id="s-intro" label="Opening sequence" hint="Shown once per visitor; always skippable." checked={v.introEnabled} onChange={(x) => set("introEnabled", x)} />
            <Toggle id="s-cursor" label="Signal cursor" hint="Decorative reticle on desktop; the native cursor stays." checked={v.customCursor} onChange={(x) => set("customCursor", x)} />
            <Toggle id="s-smooth" label="Smooth scrolling" hint="Desktop pointers only." checked={v.smoothScroll} onChange={(x) => set("smoothScroll", x)} />
          </div>
        </Panel>

        <Panel title="Public visibility" id="visibility">
          <div className="grid gap-3 sm:grid-cols-2">
            <Toggle id="s-archive" label="Archive channel" hint="Certifications, achievements, services, testimonials." checked={v.showArchive} onChange={(x) => set("showArchive", x)} />
            <Toggle id="s-maint" label="Maintenance mode" hint="Replaces every public page with a maintenance notice and blocks indexing." checked={v.maintenanceMode} onChange={(x) => set("maintenanceMode", x)} />
          </div>
        </Panel>

        <Panel title="Contact" id="contact">
          <div className="grid gap-3">
            <Toggle id="s-contact" label="Accept messages through the contact form" checked={v.contactEnabled} onChange={(x) => set("contactEnabled", x)} />
            <Field label="Contact introduction" htmlFor="s-cintro" error={errors.contactIntro} hint="Shown above the form when the section has no description of its own.">
              <Textarea {...fieldAria("s-cintro", errors.contactIntro, "x")} rows={2} value={v.contactIntro} onChange={(e) => set("contactIntro", e.target.value)} />
            </Field>
          </div>
        </Panel>
      </fieldset>
      {canEdit ? (
        <div className="flex items-center justify-end gap-3">
          {f.dirty && <span className="text-xs text-amber">Unsaved changes</span>}
          <Button type="submit" variant="primary" loading={pending} disabled={!f.dirty}>
            Save settings
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted">Only administrators can change site settings.</p>
      )}
    </form>
  );
}

export type SeoValues = { titleTemplate: string; defaultTitle: string; description: string; canonicalBase: string; ogImageId: string; allowIndexing: boolean; twitterHandle: string };

export function SeoForm({ initial, ogPreview }: { initial: SeoValues; ogPreview: { url: string; filename: string; kind: "IMAGE" | "DOCUMENT" } | null }) {
  const router = useRouter();
  const toast = useToast();
  const f = useSaveForm(initial);
  const [preview, setPreview] = React.useState(ogPreview);
  const [pending, start] = React.useTransition();
  const { values: v, set, errors } = f;
  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveSeoSettingsAction({ values: v });
          if (res.ok) {
            f.setErrors({});
            f.setSaved(v);
            toast({ tone: "success", message: "SEO settings saved." });
            router.refresh();
          } else {
            f.setErrors(res.error.fieldErrors ?? {});
            toast({ tone: "error", message: res.error.message });
          }
        });
      }}
    >
      <Panel title="Defaults" description="Used on every page unless a page or project overrides them.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Default title" htmlFor="seo-title" error={errors.defaultTitle} hint="The home page title.">
            <Input {...fieldAria("seo-title", errors.defaultTitle, "x")} value={v.defaultTitle} onChange={(e) => set("defaultTitle", e.target.value)} />
          </Field>
          <Field label="Title template" htmlFor="seo-template" error={errors.titleTemplate} hint="%s is replaced by the page title.">
            <Input {...fieldAria("seo-template", errors.titleTemplate, "x")} value={v.titleTemplate} onChange={(e) => set("titleTemplate", e.target.value)} />
          </Field>
          <Field label="Description" htmlFor="seo-desc" error={errors.description} hint={`${v.description.length}/170`} className="sm:col-span-2">
            <Textarea {...fieldAria("seo-desc", errors.description, "x")} rows={3} maxLength={170} value={v.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <Field label="Canonical base URL" htmlFor="seo-canonical" error={errors.canonicalBase} hint="Your production domain, e.g. https://example.com. Defaults to SITE_URL.">
            <Input {...fieldAria("seo-canonical", errors.canonicalBase, "x")} type="url" value={v.canonicalBase} onChange={(e) => set("canonicalBase", e.target.value)} />
          </Field>
          <Field label="X / Twitter handle" htmlFor="seo-twitter" error={errors.twitterHandle}>
            <Input {...fieldAria("seo-twitter", errors.twitterHandle)} value={v.twitterHandle} onChange={(e) => set("twitterHandle", e.target.value)} placeholder="@handle" />
          </Field>
          <Field label="Default social image" htmlFor="seo-og" error={errors.ogImageId} hint="1200×630 recommended." className="sm:col-span-2">
            <MediaField id="seo-og" accept="image" value={v.ogImageId || null} preview={v.ogImageId ? preview : null} onChange={(id, m: PickedMedia | null) => { if (m) setPreview({ url: m.url, filename: m.filename, kind: m.kind }); set("ogImageId", id ?? ""); }} />
          </Field>
          <div className="sm:col-span-2">
            <Toggle id="seo-index" label="Allow search engines to index the site" hint="When off, robots.txt disallows everything and pages are marked noindex." checked={v.allowIndexing} onChange={(x) => set("allowIndexing", x)} />
          </div>
        </div>
      </Panel>
      <div className="flex items-center justify-end gap-3">
        {f.dirty && <span className="text-xs text-amber">Unsaved changes</span>}
        <Button type="submit" variant="primary" loading={pending} disabled={!f.dirty}>
          Save SEO settings
        </Button>
      </div>
    </form>
  );
}

export function ChangePasswordForm() {
  const toast = useToast();
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [pending, start] = React.useTransition();
  const ref = React.useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      noValidate
      className="grid max-w-xl gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const next = String(fd.get("newPassword"));
        if (next !== String(fd.get("confirm"))) return setErrors({ confirm: ["Passwords do not match."] });
        start(async () => {
          const res = await changePasswordAction({ currentPassword: String(fd.get("currentPassword")), newPassword: next });
          if (res.ok) {
            setErrors({});
            ref.current?.reset();
            toast({ tone: "success", message: "Password changed. Your other sessions were signed out." });
          } else {
            setErrors(res.error.fieldErrors ?? {});
            toast({ tone: "error", message: res.error.message });
          }
        });
      }}
    >
      <Field label="Current password" htmlFor="cp-current" error={errors.currentPassword} className="sm:col-span-2">
        <Input {...fieldAria("cp-current", errors.currentPassword)} name="currentPassword" type="password" autoComplete="current-password" />
      </Field>
      <Field label="New password" htmlFor="cp-new" error={errors.newPassword} hint="12+ characters, letters plus numbers or symbols.">
        <Input {...fieldAria("cp-new", errors.newPassword, "x")} name="newPassword" type="password" autoComplete="new-password" />
      </Field>
      <Field label="Confirm new password" htmlFor="cp-confirm" error={errors.confirm}>
        <Input {...fieldAria("cp-confirm", errors.confirm)} name="confirm" type="password" autoComplete="new-password" />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" variant="primary" size="sm" loading={pending}>
          Change password
        </Button>
      </div>
    </form>
  );
}
