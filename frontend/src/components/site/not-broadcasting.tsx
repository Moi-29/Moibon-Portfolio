/** Shown when no profile exists yet — an honest, designed empty state for a fresh installation. */
export function NotBroadcasting({ siteName }: { siteName: string }) {
  return (
    <section className="shell flex min-h-[100svh] flex-col justify-center gap-6 py-32">
      <p className="meta">
        <span className="text-amber">CH 00</span> — Standby
      </p>
      <h1 className="display text-headline max-w-4xl text-balance text-ivory">{siteName} is preparing its first transmission.</h1>
      <p className="max-w-xl text-muted">There is nothing published here yet. Please check back soon.</p>
    </section>
  );
}
