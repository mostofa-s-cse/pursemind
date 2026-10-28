"use client";

import { useEffect, useRef, useState } from "react";
import { intlLocale } from "@/lib/money";

/** Counts from 0 to `value` once when scrolled into view. Server-renders the final number so it never flashes empty. */
export function CountUp({ value, locale, prefix = "", duration = 1600 }: { value: number; locale: string; prefix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(value);
  const fmt = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / duration);
        setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, duration]);

  return (
    <span ref={ref} className="num">
      {prefix}
      {fmt.format(n)}
    </span>
  );
}
