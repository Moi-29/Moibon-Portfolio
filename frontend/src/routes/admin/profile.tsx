import { useLoaderData } from "react-router";
import type { getProfileForEditor } from "~/services/site.service";
import { load } from "@/api/http";
import { PageHeader } from "@/components/console/layout";
import { ProfileForm, type ProfileValues } from "@/features/site/profile-form";
import type { Jsonify } from "@/lib/jsonify";

export const handle = { title: "Profile" };

type Data = Jsonify<Awaited<ReturnType<typeof getProfileForEditor>>>;

export function loader({ request }: { request: Request }) {
  return load<Data>("/api/admin/profile", request);
}

export function ProfilePage() {
  const { profile: p, bio, previews } = useLoaderData() as Data;
  const initial: ProfileValues = {
    fullName: p?.fullName ?? "",
    title: p?.title ?? "",
    headline: p?.headline ?? "",
    positioning: p?.positioning ?? "",
    summary: p?.summary ?? "",
    bio,
    philosophy: p?.philosophy ?? "",
    approach: p?.approach ?? "",
    interests: (p?.interests ?? []).join(", "),
    location: p?.location ?? "",
    email: p?.email ?? "",
    phone: p?.phone ?? "",
    showEmail: p?.showEmail ?? true,
    showPhone: p?.showPhone ?? false,
    availability: p?.availability ?? "AVAILABLE",
    availabilityNote: p?.availabilityNote ?? "",
    primaryCtaLabel: p?.primaryCtaLabel ?? "",
    primaryCtaHref: p?.primaryCtaHref ?? "",
    secondaryCtaLabel: p?.secondaryCtaLabel ?? "",
    secondaryCtaHref: p?.secondaryCtaHref ?? "",
    portraitId: p?.portraitId ?? "",
    cvId: p?.cvId ?? "",
  };
  return (
    <>
      <PageHeader title="Profile" description="Your identity across the public site: hero, About, contact details and CV." />
      <ProfileForm initial={initial} previews={previews} exists={Boolean(p)} />
    </>
  );
}
