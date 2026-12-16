
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-md border border-danger/30 bg-danger/5 p-6">
      <AlertTriangle className="size-5 text-danger" />
      <h1 className="text-base font-semibold text-ivory">This page could not be loaded</h1>
      <p className="max-w-lg text-sm text-muted">The error has been logged{error.digest ? ` (reference ${error.digest})` : ""}. If the database is unreachable, check DATABASE_URL and your database provider’s status.</p>
      <Button size="sm" variant="outline" onClick={reset}>
        <RotateCw /> Try again
      </Button>
    </div>
  );
}
