
import * as React from "react";
import { TextScramble } from "@/components/motion/primitives";

export const INTRO_COOKIE = "atelier_intro";

/**
 * Opening "acquisition" sequence: noise → the carrier locks → the identity resolves.
 * Server-rendered only for first visits. It dismisses itself through pure CSS
 * (see .intro-overlay in globals.css), so it can never trap a visitor if JavaScript
 * fails; JavaScript only adds Skip/Esc and remembers the preference in a cookie.
 */
export function Intro({ name, title }: { name: string; title: string | null }) {
  const [gone, setGone] = React.useState(false);

  React.useEffect(() => {
    document.cookie = `${INTRO_COOKIE}=seen; Max-Age=31536000; Path=/; SameSite=Lax`;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setGone(true);
    window.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => setGone(true), 1400);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, []);

  if (gone) return null;

  return (
    <div className="intro-overlay fixed inset-0 z-[80] grid place-items-center bg-obsidian" role="presentation">
      <div className="flex w-[min(42rem,86vw)] flex-col items-center gap-8 text-center">
        <span className="meta">Acquiring signal</span>
        <svg viewBox="0 0 600 80" className="h-16 w-full text-silver" aria-hidden>
          <path
            className="intro-wave"
            pathLength={1}
            d="M0 40 C 40 40, 50 8, 75 8 S 110 72, 150 72 S 190 8, 225 8 S 260 72, 300 40 S 340 8, 375 8 S 410 72, 450 72 S 490 8, 525 8 S 560 40, 600 40"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
        <div>
          <p className="display text-4xl text-ivory sm:text-6xl">
            <TextScramble text={name} duration={1000} delay={250} />
          </p>
          {title && <p className="meta mt-3">{title}</p>}
        </div>
      </div>
      <button type="button" onClick={() => setGone(true)} className="meta absolute bottom-8 right-8 rounded-xs border border-line-strong px-3 py-2 !text-ivory hover:border-ivory/50">
        Skip intro
      </button>
    </div>
  );
}
