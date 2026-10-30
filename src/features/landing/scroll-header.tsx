"use client";

import { useEffect, useRef } from "react";

/**
 * Landing header that suits whatever is behind it. It looks at the section right under its bottom edge: sections marked
 * `data-tone="dark"` (the hero, the security band, the dark cards) give it white text and dark glass; everything else
 * gives it the page's own colours as light glass (dark glass in dark mode, through the theme tokens). At the very top it
 * is fully transparent so it melts into the hero. Sets `data-tone` and `data-scrolled`; the look lives in class names.
 */
export function ScrollHeader({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      el.toggleAttribute("data-scrolled", window.scrollY > 24);
      // elementFromPoint skips the header's own pointer-events-none children only, so probe just below it.
      const probe = document.elementFromPoint(window.innerWidth / 2, el.getBoundingClientRect().bottom + 1);
      const tone = probe?.closest<HTMLElement>("[data-tone]")?.dataset.tone === "dark" ? "dark" : "light";
      if (el.dataset.tone !== tone) el.dataset.tone = tone;
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return (
    // Starts dark: the page opens on the dark hero, so there is no flash before the first measurement.
    <header ref={ref} data-tone="dark" className={className}>
      {children}
    </header>
  );
}
