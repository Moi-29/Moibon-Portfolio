import { useLoaderData, useRouteLoaderData } from "react-router";
import { CheckCircle2, CircleAlert } from "lucide-react";
import type { getSettings } from "~/services/site.service";
import type { integrationStatus } from "~/env";
import { load } from "@/api/http";
import { PageHeader, Panel } from "@/components/console/layout";
import { ChangePasswordForm, SiteSettingsForm } from "@/features/site/settings-forms";
import type { ShellData } from "./console-layout";
import type { Jsonify } from "@/lib/jsonify";

export const handle = { title: "Settings" };

type Settings = Jsonify<Awaited<ReturnType<typeof getSettings>>>;
export type SettingsData = { site: Settings["site"]; seo: Settings["seo"]; ogPreview: Settings["ogPreview"]; integrations: ReturnType<typeof integrationStatus> };

export function loader({ request }: { request: Request }) {
  return load<SettingsData>("/api/admin/settings", request);
}

function Status({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      {ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Configured" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber" aria-label="Needs attention" />}
      <div>
        <p className="text-[13px] text-ivory">{label}</p>
        <p className="text-xs text-muted">{detail}</p>
      </div>
    </li>
  );
}

export function SettingsPage() {
  const { site, integrations: s } = useLoaderData() as SettingsData;
  const shell = useRouteLoaderData("console") as ShellData;
  return (
    <>
      <PageHeader title="Settings" description="Site behaviour, appearance, visibility and your account. Secrets are configured as server environment variables and are never shown here." />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <SiteSettingsForm
          canEdit={shell.user.role === "ADMIN"}
          initial={{
            siteName: site?.siteName ?? "The Signal Atelier",
            introEnabled: site?.introEnabled ?? true,
            backgroundMode: site?.backgroundMode ?? "FULL",
            customCursor: site?.customCursor ?? true,
            smoothScroll: site?.smoothScroll ?? true,
            contactEnabled: site?.contactEnabled ?? true,
            contactIntro: site?.contactIntro ?? "",
            footerStatement: site?.footerStatement ?? "",
            copyrightName: site?.copyrightName ?? "",
            showArchive: site?.showArchive ?? true,
            maintenanceMode: site?.maintenanceMode ?? false,
          }}
        />
        <div className="flex flex-col gap-6">
          <Panel title="Integrations" description="Status only — values stay server-side." className="h-fit">
            <ul className="divide-y divide-line">
              <Status ok={s.email.configured} label="Email (Resend)" detail={s.email.configured ? (s.email.notifyTarget ? "Configured. Contact notifications are sent." : "Configured, but CONTACT_NOTIFY_TO is not set — no contact notifications.") : "Not configured. Messages are stored but no email is sent; password reset emails are unavailable."} />
              <Status ok={s.storage.productionReady} label={`Media storage (${s.storage.driver})`} detail={s.storage.productionReady ? "S3-compatible object storage." : "Local disk — development only. Set STORAGE_DRIVER=s3 for production."} />
              <Status ok={s.analytics.saltConfigured} label="Analytics" detail={s.analytics.saltConfigured ? "First-party analytics with a dedicated salt." : "Recording, using AUTH_SECRET as salt. Set ANALYTICS_SALT to separate them."} />
            </ul>
          </Panel>
          <Panel title="Security" id="security" description="Change your password. Other sessions are signed out." className="h-fit">
            <ChangePasswordForm />
          </Panel>
        </div>
      </div>
    </>
  );
}
