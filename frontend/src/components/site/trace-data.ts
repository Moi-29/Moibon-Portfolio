import type { PublicEducation, PublicExperience } from "~/services/public.service";

/** Server-safe mappers from public read models to Trace entries. */
const TYPE_LABEL: Record<PublicExperience["employmentType"], string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  CONTRACT: "Contract",
  FREELANCE: "Freelance",
  INTERNSHIP: "Internship",
  VOLUNTEER: "Volunteer",
};

export type TraceEntry = {
  id: string;
  start: string;
  end: string | null;
  current: boolean;
  title: string;
  org: string;
  orgUrl?: string | null;
  meta: string[];
  description: string | null;
  points: string[];
};

export function experienceToTrace(e: PublicExperience): TraceEntry {
  return {
    id: e.id,
    start: e.startDate,
    end: e.endDate,
    current: e.isCurrent,
    title: e.position,
    org: e.organization,
    orgUrl: e.url,
    meta: [TYPE_LABEL[e.employmentType], e.location].filter((v): v is string => Boolean(v)),
    description: e.description,
    points: e.achievements,
  };
}

export function educationToTrace(e: PublicEducation): TraceEntry {
  return {
    id: e.id,
    start: e.startDate,
    end: e.endDate,
    current: e.isCurrent,
    title: [e.degree, e.field].filter(Boolean).join(", "),
    org: e.institution,
    meta: [e.location].filter((v): v is string => Boolean(v)),
    description: e.description,
    points: [],
  };
}

