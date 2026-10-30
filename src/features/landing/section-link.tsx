"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scrolls to a landing-page section and moves keyboard focus there, without touching the address bar. */
function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
  return true;
}

/**
 * Link to a section of the landing page (`/#features` and so on). On the landing page it scrolls smoothly and keeps the
 * URL clean (no `#features`); from any other page it opens the landing page, where `SectionHashCleaner` scrolls and
 * then drops the hash. Without JavaScript it is an ordinary anchor link, so it always works.
 */
export function SectionLink({ section, className, children }: { section: string; className?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <Link
      href={`/#${section}`}
      className={className}
      onClick={(e) => {
        if (pathname !== "/" || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        if (scrollToSection(section)) e.preventDefault();
      }}
    >
      {children}
    </Link>
  );
}

/**
 * On the landing page: when it is opened with `#section`, or the hash changes while it is open (a pasted or typed
 * link), scroll there and remove the hash from the URL.
 */
export function SectionHashCleaner() {
  useEffect(() => {
    let frame = 0;
    const clean = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      // Wait a frame so the section exists and the browser's own jump does not fight ours.
      frame = requestAnimationFrame(() => {
        scrollToSection(id);
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      });
    };
    clean();
    window.addEventListener("hashchange", clean);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", clean);
    };
  }, []);
  return null;
}
