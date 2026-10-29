"use client";

import { useEffect, useRef } from "react";

/**
 * Pointer effects for the landing page, all driven by CSS variables so React never re-renders:
 * - a soft ring that trails the cursor and grows over links and buttons,
 * - a spotlight inside cards (`.bento`) that follows the pointer,
 * - a glow in the dark sections (`[data-glow]`) that follows the pointer,
 * - a gentle 3D tilt on `[data-tilt]` (the hero phone).
 * Only on devices with a precise pointer, and never when the visitor asked for reduced motion.
 */
export function LandingEffects() {
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return;

    const el = ring.current;
    let x = -100, y = -100, rx = x, ry = y, frame = 0, last: { x: number; y: number; target: EventTarget | null } | null = null;

    const apply = () => {
      frame = 0;
      if (!last) return;
      const target = last.target instanceof Element ? last.target : null;

      const card = target?.closest<HTMLElement>(".bento");
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${last.x - r.left}px`);
        card.style.setProperty("--my", `${last.y - r.top}px`);
      }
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
      el?.toggleAttribute("data-hover", !!target?.closest("a, button, [role='button'], summary"));
    };

    // The ring eases toward the pointer every frame while it is moving.
    let follow = 0;
    const tick = () => {
      rx += (x - rx) * 0.2;
      ry += (y - ry) * 0.2;
      el?.style.setProperty("transform", `translate3d(${rx}px, ${ry}px, 0)`);
      follow = Math.abs(x - rx) + Math.abs(y - ry) > 0.3 ? requestAnimationFrame(tick) : 0;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      last = { x, y, target: e.target };
      el?.setAttribute("data-on", "");
      frame ||= requestAnimationFrame(apply);
      follow ||= requestAnimationFrame(tick);
    };
    const onLeave = () => el?.removeAttribute("data-on");
    const onDown = () => el?.setAttribute("data-down", "");
    const onUp = () => el?.removeAttribute("data-down");

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(follow);
    };
  }, []);

  return <div ref={ring} className="cursor-ring" aria-hidden="true" />;
}
