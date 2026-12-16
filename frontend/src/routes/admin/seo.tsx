import { redirect, useLoaderData } from "react-router";
import { Link } from "@/lib/router";
import { load } from "@/api/http";
import { PageHeader, Panel } from "@/components/console/layout";
import { SeoForm } from "@/features/site/settings-forms";
import type { SettingsData } from "./settings";

export const handle = { title: "SEO" };

/** ADMIN-only page (editors are redirected to the overview). */
export async function loader({ request }: { request: Request }) {
  const shell = await load<{ user: { role: "ADMIN" | "EDITOR" } }>("/api/admin/shell", request);
  if (shell.user.role !== "ADMIN") throw redirect("/admin?denied=1");
  return load<SettingsData>("/api/admin/settings", request);
}

export function SeoPage() {
  const { seo, ogPreview } = useLoaderData() as SettingsData;
  return (
    <>
      <PageHeader title="SEO" description="Global metadata, social sharing and indexing. Dynamic metadata, Open Graph, X cards, the XML sitemap, robots.txt, canonical URLs and structured data are generated from these values." />
      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <SeoForm
          initial={{
            titleTemplate: seo?.titleTemplate ?? "%s — The Signal Atelier",
            defaultTitle: seo?.defaultTitle ?? "The Signal Atelier",
            description: seo?.description ?? "",
            canonicalBase: seo?.canonicalBase ?? "",
            ogImageId: seo?.ogImageId ?? "",
            allowIndexing: seo?.allowIndexing ?? true,
            twitterHandle: seo?.twitterHandle ?? "",
          }}
          ogPreview={ogPreview}
        />
        <Panel title="Per-page & per-project" className="h-fit">
          <ul className="flex flex-col gap-3 text-[13px] text-silver">
            <li>Page titles and descriptions: <Link className="text-amber underline underline-offset-2" href="/admin/pages">Pages & content</Link> → Page metadata.</li>
            <li>Project titles, descriptions, canonical URLs and noindex: in each project’s <Link className="text-amber underline underline-offset-2" href="/admin/projects">Links & SEO</Link> tab.</li>
            <li>
              Generated files: <a className="font-mono text-xs text-amber underline underline-offset-2" href="/sitemap.xml" target="_blank" rel="noopener">/sitemap.xml</a> · <a className="font-mono text-xs text-amber underline underline-offset-2" href="/robots.txt" target="_blank" rel="noopener">/robots.txt</a>
            </li>
          </ul>
        </Panel>
      </div>
    </>
  );
}
