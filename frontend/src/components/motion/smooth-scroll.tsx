
import * as React from "react";
import { useLocation } from "react-router";
import { useMotionPreference } from "./motion-preference";

/**
 * Lenis smooth scrolling for desktop pointers only, driven from GSAP's ticker so
 * ScrollTrigger and Lenis share one animation frame. Disabled for reduced motion
 * and touch devices (native scrolling is better there).
 */
export function SmoothScroll() {
  const { smoothScroll } = useMotionPreference();
  const { pathname, hash } = useLocation();
  const lenisRef = React.useRef<import("lenis").default | null>(null);

  React.useEffect(() => {
    if (!smoothScroll) return;
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const [{ default: Lenis }, { gsap, ScrollTrigger }] = await Promise.all([import("lenis"), import("@/lib/gsap")]);
      if (disposed) return;
      const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.9, anchors: true });
      lenisRef.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);
      const raf = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      cleanup = () => {
        gsap.ticker.remove(raf);
        lenis.destroy();
        lenisRef.current = null;
      };
    })();
    return () => {
      disposed = true;
      cleanup();
    };
  }, [smoothScroll]);

  React.useEffect(() => {
    if (hash) {
      const id = hash.slice(1);
      let tries = 0;
      const tryScroll = () => {
        const el = document.getElementById(id);
        if (el) {
          if (lenisRef.current) {
            lenisRef.current.scrollTo(el, { duration: 1.0 });
          } else {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        } else if (tries < 12) {
          tries++;
          requestAnimationFrame(tryScroll);
        }
      };
      requestAnimationFrame(tryScroll);
    } else {
      lenisRef.current?.scrollTo(0, { immediate: true });
    }
  }, [pathname, hash]);

  return null;
}
