import { useLoaderData } from "react-router";
import type { projectEditorOptions } from "~/services/project.service";
import { load } from "@/api/http";
import { EMPTY_PROJECT, ProjectEditor } from "@/features/projects/project-editor";

export const handle = { title: "New project" };

type Options = Awaited<ReturnType<typeof projectEditorOptions>>;

export function loader({ request }: { request: Request }) {
  return load<Options>("/api/admin/projects/options", request);
}

export function NewProjectPage() {
  const options = useLoaderData() as Options;
  return <ProjectEditor initial={EMPTY_PROJECT} previews={{}} options={options} />;
}
