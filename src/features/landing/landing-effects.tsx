"use client";

import { useEffect } from "react";

/**
 * Landing-page extras on top of the site-wide CursorEffect: a glow in the dark sections (`[data-glow]`) that follows
 * the pointer, and a gentle 3D tilt on `[data-tilt]` (the hero phone). Mouse/trackpad only, never with reduced motion.
 */
export function LandingEffects() {
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last: { x: number; y: number; target: EventTarget | null } | null = null;

    const apply = () => {
      frame = 0;
      if (!last) return;
      const target = last.target instanceof Element ? last.target : null;
      const glow = target?.closest<HTMLElement>("[data-glow]");
      if (glow) {
        const r = glow.getBoundingClientRect();
        glow.style.setProperty("--gx", `${last.x - r.left}px`);
        glow.style.setProperty("--gy", `${last.y - r.top}px`);
      }
      for (const t of document.querySelectorAll<HTMLElement>("[data-tilt]")) {
        const r = t.getBoundingClientRect();
        const dx = (last.x - (r.left + r.width / 2)) / window.innerWidth;
        const dy = (last.y - (r.top + r.height / 2)) / window.innerHeight;
        t.style.setProperty("--ry", `${(dx * 10).toFixed(2)}deg`);
        t.style.setProperty("--rx", `${(-dy * 8).toFixed(2)}deg`);
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      last = { x: e.clientX, y: e.clientY, target: e.target };
      frame ||= requestAnimationFrame(apply);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
