
import { RotateCw } from "lucide-react";

/** Public error boundary — e.g. the database is unreachable. Never shows internals. */
export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="shell flex min-h-[80svh] flex-col justify-center gap-6 py-32">
      <p className="meta">
        <span className="text-danger">CH —</span> Signal lost
      </p>
      <h1 className="display text-headline text-ivory">The transmission was interrupted.</h1>
      <p className="max-w-lg text-muted">Something went wrong while loading this page. It has been logged. Please try again in a moment.</p>
      <button type="button" onClick={reset} className="inline-flex w-fit items-center gap-2 rounded-full border border-line-strong px-5 py-2.5 text-sm text-ivory hover:border-amber hover:text-amber">
        <RotateCw className="size-4" /> Retry
      </button>
    </section>
  );
}
