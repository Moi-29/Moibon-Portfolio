
import * as React from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import { useMotionPreference } from "./motion-preference";

/**
 * A signal "reticle" that follows the pointer on desktop. It is purely decorative:
 * the native cursor stays visible, so standard interaction is never replaced.
 * Grows over interactive elements; shows a label from [data-cursor="…"].
 */
export function SignalCursor() {
  const { customCursor } = useMotionPreference();
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 500, damping: 40, mass: 0.3 });
  const sy = useSpring(y, { stiffness: 500, damping: 40, mass: 0.3 });
  const [state, setState] = React.useState<{ active: boolean; label: string | null }>({ active: false, label: null });

  React.useEffect(() => {
    if (!customCursor) return;
    const move = (e: PointerEvent) => {
      x.set(e.clientX);
      y.set(e.clientY);
    };
    const over = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("a, button, [data-cursor], input, textarea, select, label");
      setState({ active: Boolean(el), label: el?.dataset.cursor ?? null });
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerover", over, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", over);
    };
  }, [customCursor, x, y]);

  if (!customCursor) return null;
  return (
    <motion.div aria-hidden className="pointer-events-none fixed left-0 top-0 z-[70] mix-blend-difference" style={{ x: sx, y: sy }}>
      <motion.div
        className="-translate-x-1/2 -translate-y-1/2 rounded-full border border-ivory/80"
        animate={{ width: state.label ? 72 : state.active ? 40 : 14, height: state.label ? 72 : state.active ? 40 : 14, opacity: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
      />
      {state.label && (
        <span className="meta absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap !text-[9px] !text-ivory">{state.label}</span>
      )}
    </motion.div>
  );
}
