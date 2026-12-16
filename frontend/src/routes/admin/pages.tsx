import { useLoaderData } from "react-router";
import { load } from "@/api/http";
import { PageHeader } from "@/components/console/layout";
import { LinkTabs } from "@/components/console/link-tabs";
import { PageContentEditor } from "@/features/site/page-content-editor";
import { PAGE_KEYS, PAGE_REGISTRY, type PageKey } from "@/lib/content/sections";

export const handle = { title: "Pages & content" };

type Section = { key: string; label: string; description: string; cta: boolean; eyebrow: string; heading: string; body: string; ctaLabel: string; ctaHref: string; visible: boolean; saved: boolean; sortOrder: number };
type Data = { key: PageKey; sections: Section[]; meta: { seoTitle: string; seoDescription: string; noIndex: boolean } };

export function loader({ request }: { request: Request }) {
  const tab = new URL(request.url).searchParams.get("tab");
  const key: PageKey = PAGE_KEYS.includes(tab as PageKey) ? (tab as PageKey) : "home";
  return load<Data>(`/api/admin/pages/${key}`, request);
}

export function PagesPage() {
  const { key, sections, meta: page } = useLoaderData() as Data;
  return (
    <>
      <PageHeader title="Pages & content" description="Headings, descriptions, calls to action, visibility and order for each public page. Content such as projects and skills is managed in its own module." />
      <LinkTabs basePath="/admin/pages" current={key} tabs={PAGE_KEYS.map((k) => ({ value: k, label: PAGE_REGISTRY[k].title }))} />
      <PageContentEditor
        key={key}
        pageKey={key}
        sections={sections}
        orderable={key === "home"}
        meta={page}
      />
    </>
  );
}
