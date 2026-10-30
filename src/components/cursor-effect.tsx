"use client";

import { useEffect, useRef } from "react";

/** Elements that get a soft light following the pointer: shadcn cards, app panels (`data-spot`) and landing tiles. */
const SPOT = '[data-spot], [data-slot="card"], .bento';

/**
 * Pointer effects for the public pages (home, sign-in/up, Terms, Privacy); the signed-in app and admin do not mount it: a ring that trails the cursor and grows over anything
 * clickable, and a spotlight inside the card under the pointer. Driven by CSS variables, so React never re-renders.
 * Only with a precise pointer (mouse/trackpad) and never when the visitor asked for reduced motion.
 */
export function CursorEffect() {
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ring.current;
    // The spotlight CSS only applies while this is mounted (see globals.css: html[data-cursor]).
    document.documentElement.dataset.cursor = "on";
    let x = -100, y = -100, rx = x, ry = y, follow = 0, frame = 0;
    let last: { x: number; y: number; target: Element | null } | null = null;
    let lit: HTMLElement | null = null;

    const apply = () => {
      frame = 0;
      if (!last) return;
      const card = last.target?.closest<HTMLElement>(SPOT) ?? null;
      if (lit && lit !== card) {
        lit.style.removeProperty("--mx");
        lit.style.removeProperty("--my");
      }
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${last.x - r.left}px`);
        card.style.setProperty("--my", `${last.y - r.top}px`);
      }
      lit = card;
      el?.toggleAttribute("data-hover", !!last.target?.closest("a, button, [role='button'], [role='tab'], [role='option'], summary, label, select, input, textarea"));
    };

    // The ring eases toward the pointer each frame while it is still moving.
    const tick = () => {
      rx += (x - rx) * 0.22;
      ry += (y - ry) * 0.22;
      el?.style.setProperty("transform", `translate3d(${rx}px, ${ry}px, 0)`);
      follow = Math.abs(x - rx) + Math.abs(y - ry) > 0.3 ? requestAnimationFrame(tick) : 0;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      last = { x, y, target: e.target instanceof Element ? e.target : null };
      el?.setAttribute("data-on", "");
      frame ||= requestAnimationFrame(apply);
      follow ||= requestAnimationFrame(tick);
    };
    const onLeave = () => {
      el?.removeAttribute("data-on");
      lit?.style.removeProperty("--mx");
      lit?.style.removeProperty("--my");
      lit = null;
    };
    const onDown = () => el?.setAttribute("data-down", "");
    const onUp = () => el?.removeAttribute("data-down");

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      delete document.documentElement.dataset.cursor;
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
