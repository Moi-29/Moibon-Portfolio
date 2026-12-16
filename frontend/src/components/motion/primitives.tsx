
import * as React from "react";
import { motion, useMotionValue, useSpring, type HTMLMotionProps } from "motion/react";
import { useMotionPreference } from "./motion-preference";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Section/element entrance on first view. Content is visible without JS (SSR renders final state for reduced motion). */
export function Reveal({
  children,
  delay = 0,
  y = 24,
  className,
  as = "div",
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: "div" | "section" | "li" | "article" | "header";
}) {
  const { reduced } = useMotionPreference();
  const Comp = motion[as] as React.ComponentType<HTMLMotionProps<"div">>;
  if (reduced) return React.createElement(as, { className }, children);
  return (
    <Comp
      data-reveal=""
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.9, ease: EASE, delay }}
    >
      {children}
    </Comp>
  );
}

/**
 * Word-by-word masked reveal for display typography. The in-view trigger sits on the
 * container (the words themselves start clipped, so they can never intersect).
 * Screen readers get the full string once.
 */
export function SplitReveal({ text, className, delay = 0, stagger = 0.06 }: { text: string; className?: string; delay?: number; stagger?: number }) {
  const { reduced } = useMotionPreference();
  const words = text.split(/\s+/).filter(Boolean);
  if (reduced) return <span className={className}>{text}</span>;
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <motion.span
        aria-hidden
        className="inline"
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, margin: "0px 0px -8% 0px" }}
        transition={{ staggerChildren: stagger, delayChildren: delay }}
      >
        {words.map((w, i) => (
          <span key={`${w}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <motion.span
              data-reveal=""
              className="inline-block will-change-transform"
              variants={{ hidden: { y: "110%" }, shown: { y: "0%", transition: { duration: 1, ease: EASE } } }}
            >
              {w}
              {i < words.length - 1 ? "\u00A0" : ""}
            </motion.span>
          </span>
        ))}
      </motion.span>
    </span>
  );
}

const GLYPHS = "▁▂▃▄▅▆▇█░▒▓/\\|—~≈";

/**
 * Text "decodes" out of signal noise. Final text is server-rendered for SEO and no-JS;
 * the effect writes to the DOM directly (no React re-render per frame).
 */
export function TextScramble({ text, className, duration = 900, delay = 0 }: { text: string; className?: string; duration?: number; delay?: number }) {
  const { reduced } = useMotionPreference();
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (reduced || !el) return;
    let raf = 0;
    let start = 0;
    let lastFrame = 0;
    const tick = (now: number) => {
      if (!start) start = now + delay;
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      if (now - lastFrame > 45 || p >= 1) {
        lastFrame = now;
        const resolved = Math.floor(p * text.length);
        let out = "";
        for (let i = 0; i < text.length; i++) {
          const ch = text[i]!;
          out += i < resolved || ch === " " ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        el.textContent = out;
      }
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.textContent = text;
    };
  }, [text, duration, delay, reduced]);
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span ref={ref} aria-hidden>
        {text}
      </span>
    </span>
  );
}

/** Element drifts toward the pointer while hovered (desktop only). */
export function Magnetic({ children, strength = 0.28, className }: { children: React.ReactNode; strength?: number; className?: string }) {
  const { customCursor } = useMotionPreference();
  const ref = React.useRef<HTMLSpanElement>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 260, damping: 20, mass: 0.4 });
  const y = useSpring(useMotionValue(0), { stiffness: 260, damping: 20, mass: 0.4 });
  if (!customCursor) return <span className={cn("inline-flex", className)}>{children}</span>;
  return (
    <motion.span
      ref={ref}
      className={cn("inline-flex", className)}
      style={{ x, y }}
      onPointerMove={(e) => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.span>
  );
}
