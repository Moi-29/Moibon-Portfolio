export type RenderTier = "high" | "medium" | "static" | "fallback";

type NavigatorHints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    const ctx = c.getContext("webgl2") ?? c.getContext("webgl");
    const ok = Boolean(ctx);
    (ctx as WebGLRenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

/** Decide how much rendering this device should do. Conservative by default. */
export function detectTier(mode: "FULL" | "CALM" | "STATIC"): RenderTier {
  if (typeof window === "undefined") return "fallback";
  if (!hasWebGL()) return "fallback";
  const nav = navigator as NavigatorHints;
  if (nav.connection?.saveData) return "fallback";
  if (mode === "STATIC") return "static";
  const memory = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 8;
  const small = window.matchMedia("(max-width: 767px)").matches;
  if (memory <= 2 || cores <= 2) return "static";
  if (small || memory < 4 || cores <= 4 || mode === "CALM") return "medium";
  return "high";
}
