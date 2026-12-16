
import * as React from "react";
import { usePathname } from "@/lib/router";
import { useMotionPreference } from "@/components/motion/motion-preference";
import { detectTier, type RenderTier } from "./quality";

const SignalCanvas = React.lazy(() => import("./signal-canvas"));

/**
 * The living background. Always paints the lightweight CSS field first (no layout
 * shift, nothing blocks LCP), then — once the browser is idle — upgrades to WebGL
 * if the device and preferences allow it.
 */
export function SignalStage({ seed }: { seed: number }) {
  const { background } = useMotionPreference();
  const pathname = usePathname();
  const [tier, setTier] = React.useState<RenderTier>("fallback");

  React.useEffect(() => {
    // Start WebGL only after the page has loaded and the main thread is idle, so the
    // 3D bundle and shader compilation never compete with first paint or input.
    let cancelled = false;
    let idleId: number | undefined;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const decide = () => !cancelled && setTier(detectTier(background));
    const schedule = () => {
      if (w.requestIdleCallback) idleId = w.requestIdleCallback(decide, { timeout: 3000 });
      else idleId = window.setTimeout(decide, 600);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", schedule);
      if (idleId !== undefined) (w.cancelIdleCallback ?? window.clearTimeout)(idleId);
    };
  }, [background]);

  const intensity = background === "CALM" ? 0.6 : 1;
  const showRibbon = pathname === "/";

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-obsidian">
      <SignalFallback />
      {tier !== "fallback" && (
        <div className="absolute inset-0 transition-opacity duration-1000">
          <React.Suspense fallback={null}>
            <SignalCanvas tier={tier} seed={seed} intensity={intensity} showRibbon={showRibbon} />
          </React.Suspense>
        </div>
      )}
    </div>
  );
}

/** CSS/SVG field: atmospheric light, two static metallic carriers, grain. ~2 KB, no JS work. */
export function SignalFallback() {
  return (
    <div className="grain absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_78%_8%,rgba(185,190,199,0.10),transparent_70%),radial-gradient(45%_40%_at_8%_92%,rgba(233,166,75,0.06),transparent_70%)]" />
      <svg className="absolute inset-x-0 top-[38%] h-[40vh] w-full opacity-40" viewBox="0 0 1440 400" preserveAspectRatio="none">
        <defs>
          <linearGradient id="carrier-metal" x1="0" x2="1">
            <stop offset="0" stopColor="#B9BEC7" stopOpacity="0" />
            <stop offset="0.35" stopColor="#B9BEC7" stopOpacity="0.55" />
            <stop offset="0.6" stopColor="#F0EEE8" stopOpacity="0.8" />
            <stop offset="1" stopColor="#B9BEC7" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 220 C 240 120, 420 320, 720 210 S 1200 110, 1440 200" fill="none" stroke="url(#carrier-metal)" strokeWidth="1.5" />
        <path d="M0 260 C 300 200, 520 330, 760 250 S 1180 180, 1440 250" fill="none" stroke="url(#carrier-metal)" strokeWidth="0.8" opacity="0.6" />
      </svg>
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_40%,transparent_55%,rgba(9,10,13,0.85))]" />
    </div>
  );
}
