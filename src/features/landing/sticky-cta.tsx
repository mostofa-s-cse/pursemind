"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRightIcon } from "lucide-react";

/**
 * Phones only: once the hero's own buttons have scrolled away, a glass bar keeps "create your account" within reach
 * (same recipe as the app's bottom bar). Hidden from the start of the page, so it never doubles the hero buttons.
 */
export function StickyCta({ primary, secondary }: { primary: string; secondary: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const update = () => setShow(window.scrollY > 640);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <div
      aria-hidden={!show}
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-all duration-300 md:hidden ${show ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}
    >
      <div className="pointer-events-auto mx-auto flex max-w-md items-center gap-2 rounded-full border border-white/20 bg-background/60 p-1.5 shadow-[0_8px_30px_-8px_rgb(0_0_0/0.35),inset_0_1px_0_0_rgb(255_255_255/0.15)] backdrop-blur-xl backdrop-saturate-150 dark:bg-white/[0.08]">
        <Link href="/login" tabIndex={show ? 0 : -1} className="inline-flex h-11 shrink-0 items-center rounded-full px-5 text-sm font-medium">
          {secondary}
        </Link>
        <Link
          href="/signup"
          tabIndex={show ? 0 : -1}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm"
        >
          {primary}
          <ArrowRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
