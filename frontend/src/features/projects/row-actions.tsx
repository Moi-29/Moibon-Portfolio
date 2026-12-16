
import * as React from "react";
import { Link } from "@/lib/router";
import { useRouter } from "@/lib/router";
import { ArrowDown, ArrowUp, Copy, ExternalLink, Eye, EyeOff, MoreHorizontal, Pencil, RotateCcw, Star, StarOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/feedback";
import {
  duplicateProjectAction,
  moveProjectAction,
  purgeProjectAction,
  restoreProjectAction,
  setProjectFeaturedAction,
  setProjectStatusAction,
  trashProjectAction,
} from "@/api/projects";

type P = { id: string; title: string; slug: string; status: "DRAFT" | "PUBLISHED"; featured: boolean };

export function ProjectRowActions({ project, trash, canPurge, first, last, orderable }: { project: P; trash: boolean; canPurge: boolean; first: boolean; last: boolean; orderable: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = React.useTransition();
  const [confirm, setConfirm] = React.useState<"trash" | "purge" | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: { message: string } }>, msg: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast({ tone: "success", message: msg });
        after?.();
        router.refresh();
      } else toast({ tone: "error", message: res.error?.message ?? "Action failed." });
    });

  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${project.title}`} disabled={pending}>
            <MoreHorizontal />
          </Button>
        </MenuTrigger>
        <MenuContent>
          {trash ? (
            <>
              <MenuItem onSelect={() => run(() => restoreProjectAction({ id: project.id }), "Restored as a draft.")}>
                <RotateCcw /> Restore as draft
              </MenuItem>
              {canPurge && (
                <MenuItem destructive onSelect={() => setConfirm("purge")}>
                  <Trash2 /> Delete permanently
                </MenuItem>
              )}
            </>
          ) : (
            <>
              <MenuItem asChild>
                <Link href={`/admin/projects/${project.id}`}>
                  <Pencil /> Edit
                </Link>
              </MenuItem>
              {project.status === "PUBLISHED" && (
                <MenuItem asChild>
                  <a href={`/projects/${project.slug}`} target="_blank" rel="noopener">
                    <ExternalLink /> View on site
                  </a>
                </MenuItem>
              )}
              <MenuItem onSelect={() => run(() => setProjectStatusAction({ id: project.id, status: project.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" }), project.status === "PUBLISHED" ? "Unpublished — now a draft." : "Published.")}>
                {project.status === "PUBLISHED" ? <EyeOff /> : <Eye />} {project.status === "PUBLISHED" ? "Unpublish" : "Publish"}
              </MenuItem>
              <MenuItem onSelect={() => run(() => setProjectFeaturedAction({ id: project.id, featured: !project.featured }), project.featured ? "Removed from featured." : "Featured on the home page.")}>
                {project.featured ? <StarOff /> : <Star />} {project.featured ? "Unfeature" : "Feature"}
              </MenuItem>
              {orderable && (
                <>
                  <MenuItem disabled={first} onSelect={() => run(() => moveProjectAction({ id: project.id, direction: "up" }), "Moved up.")}>
                    <ArrowUp /> Move up
                  </MenuItem>
                  <MenuItem disabled={last} onSelect={() => run(() => moveProjectAction({ id: project.id, direction: "down" }), "Moved down.")}>
                    <ArrowDown /> Move down
                  </MenuItem>
                </>
              )}
              <MenuItem
                onSelect={() =>
                  start(async () => {
                    const res = await duplicateProjectAction({ id: project.id });
                    if (res.ok) router.push(`/admin/projects/${res.data.id}`);
                    else toast({ tone: "error", message: res.error.message });
                  })
                }
              >
                <Copy /> Duplicate as draft
              </MenuItem>
              <MenuSeparator />
              <MenuItem destructive onSelect={() => setConfirm("trash")}>
                <Trash2 /> Move to trash
              </MenuItem>
            </>
          )}
        </MenuContent>
      </Menu>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === "purge" ? "Delete permanently?" : "Move to trash?"}
        description={confirm === "purge" ? `“${project.title}” and its case study will be deleted permanently. Media files stay in the library.` : `“${project.title}” will be removed from the public site immediately. You can restore it from the trash.`}
        confirmLabel={confirm === "purge" ? "Delete permanently" : "Move to trash"}
        destructive
        loading={pending}
        onConfirm={() => {
          const c = confirm;
          setConfirm(null);
          if (c === "purge") run(() => purgeProjectAction({ id: project.id }), "Deleted permanently.");
          else run(() => trashProjectAction({ id: project.id }), "Moved to trash.");
        }}
      />
    </>
  );
}
