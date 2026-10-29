"use client";

import { useEffect, useRef } from "react";

/**
 * Landing header: see-through over the hero so the two read as one surface, then a frosted bar once the page
 * scrolls. Sets `data-scrolled`; the look lives in the class names.
 */
export function ScrollHeader({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => el.toggleAttribute("data-scrolled", window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <header ref={ref} className={className}>
      {children}
    </header>
  );
}
