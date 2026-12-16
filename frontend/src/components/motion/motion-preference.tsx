
import * as React from "react";

export type BackgroundMode = "FULL" | "CALM" | "STATIC";

type MotionPreference = {
  /** System reduced-motion preference (live). */
  reduced: boolean;
  /** Admin-selected background intensity, downgraded to STATIC when reduced. */
  background: BackgroundMode;
  smoothScroll: boolean;
  customCursor: boolean;
};

const Ctx = React.createContext<MotionPreference>({ reduced: false, background: "STATIC", smoothScroll: false, customCursor: false });

function useMediaQuery(query: string, fallback = false) {
  const subscribe = React.useCallback(
    (cb: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", cb);
      return () => mql.removeEventListener("change", cb);
    },
    [query],
  );
  return React.useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => fallback);
}

export function MotionPreferenceProvider({
  background,
  smoothScroll,
  customCursor,
  children,
}: {
  background: BackgroundMode;
  smoothScroll: boolean;
  customCursor: boolean;
  children: React.ReactNode;
}) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const finePointer = useMediaQuery("(hover: hover) and (pointer: fine)");
  const value = React.useMemo<MotionPreference>(
    () => ({
      reduced,
      background: reduced ? "STATIC" : background,
      smoothScroll: smoothScroll && !reduced && finePointer,
      customCursor: customCursor && finePointer && !reduced,
    }),
    [reduced, background, smoothScroll, customCursor, finePointer],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useMotionPreference = () => React.useContext(Ctx);
export { useMediaQuery };
