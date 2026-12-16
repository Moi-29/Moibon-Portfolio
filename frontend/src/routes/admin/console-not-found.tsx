import { Link } from "@/lib/router";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/console/layout";

export default function ConsoleNotFound() {
  return <EmptyState icon={SearchX} title="Not found" message="This record does not exist or was deleted permanently." action={<Link href="/admin" className="text-sm text-amber underline underline-offset-2">Back to overview</Link>} />;
}
