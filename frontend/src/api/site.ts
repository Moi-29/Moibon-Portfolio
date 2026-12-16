import type { z } from "zod";
import type { pageMetaSchema, pageSectionSchema, profileSchema, seoSettingsSchema, siteSettingsSchema } from "@shared/validation/site";
import type { PageKey } from "@shared/content/sections";
import { request } from "./http";

export function saveProfileAction(input: { values: z.input<typeof profileSchema> }) {
  return request<undefined>("PUT", "/api/admin/profile", input);
}
export function saveSiteSettingsAction(input: { values: z.input<typeof siteSettingsSchema> }) {
  return request<undefined>("PUT", "/api/admin/settings/site", input);
}
export function saveSeoSettingsAction(input: { values: z.input<typeof seoSettingsSchema> }) {
  return request<undefined>("PUT", "/api/admin/settings/seo", input);
}
export function savePageSectionAction(input: { values: z.input<typeof pageSectionSchema> }) {
  return request<undefined>("PUT", `/api/admin/pages/${input.values.pageKey}/sections/${encodeURIComponent(input.values.sectionKey)}`, input);
}
export function savePageMetaAction(input: { values: z.input<typeof pageMetaSchema> }) {
  return request<undefined>("PUT", `/api/admin/pages/${input.values.pageKey}/meta`, input);
}
export function movePageSectionAction(input: { pageKey: PageKey | string; sectionKey: string; direction: "up" | "down" }) {
  return request<undefined>("POST", `/api/admin/pages/${input.pageKey}/sections/${encodeURIComponent(input.sectionKey)}/move`, { direction: input.direction });
}
