import { Link } from "@/lib/router";

export default function NotFound() {
  return (
    <main className="flex min-h-[100svh] flex-col items-start justify-center gap-6 bg-obsidian px-[var(--gutter)] text-ivory">
      <p className="meta">
        <span className="text-amber">404</span> — No carrier
      </p>
      <h1 className="display text-headline max-w-3xl text-balance">This frequency is silent.</h1>
      <p className="max-w-lg text-muted">The page you tuned into does not exist or is no longer broadcasting.</p>
      <Link href="/" className="rounded-full border border-line-strong px-5 py-2.5 text-sm hover:border-amber hover:text-amber">
        Return to the carrier
      </Link>
    </main>
  );
}
