import type { PublicEducation } from "~/services/public.service";
import { formatMonthYear } from "@/lib/utils";

export function EducationList({ items }: { items: PublicEducation[] }) {
  return (
    <ul className="grid gap-5 md:grid-cols-2">
      {items.map((item) => (
        <li key={item.id} id={`education-${item.id}`} className="relative overflow-hidden rounded-xl border border-line-strong bg-gradient-to-br from-surface to-obsidian p-7 transition hover:border-amber/50">
          <span className="absolute inset-y-0 left-0 w-1 bg-amber" aria-hidden />
          <p className="meta !text-amber">
            {formatMonthYear(item.startDate!)} — {item.isCurrent ? "Present" : item.endDate ? formatMonthYear(item.endDate) : ""}
          </p>
          <h3 className="display mt-3 text-3xl text-ivory">{item.degree}</h3>
          {item.field && <p className="text-silver">{item.field}</p>}
          <p className="mt-4 text-ivory">{item.institution}</p>
          {item.location && <p className="meta mt-1">{item.location}</p>}
          {item.description && <p className="mt-4 text-sm text-muted">{item.description}</p>}
        </li>
      ))}
    </ul>
  );
}
