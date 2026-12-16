import { useLoaderData } from "react-router";
import { Trash2 } from "lucide-react";
import type { getProjectForEditor, projectEditorOptions } from "~/services/project.service";
import { load } from "@/api/http";
import { ProjectEditor, type ProjectFormValues } from "@/features/projects/project-editor";
import { EmptyState } from "@/components/console/layout";

export const handle = { title: "Edit project" };

type Data = { project: NonNullable<Awaited<ReturnType<typeof getProjectForEditor>>>; options: Awaited<ReturnType<typeof projectEditorOptions>> };

export function loader({ request, params }: { request: Request; params: { id?: string } }) {
  return load<Data>(`/api/admin/projects/${encodeURIComponent(params.id ?? "")}`, request);
}

export function EditProjectPage() {
  const { project, options } = useLoaderData() as Data;
  if (project.deleted) return <EmptyState icon={Trash2} title="This project is in the trash" message="Restore it from Projects → Trash to edit it again." />;
  return <ProjectEditor key={project.updatedAt} projectId={project.id} initial={project.values as ProjectFormValues} previews={project.previews} options={options} />;
}
