"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { LogoIcon } from "@/components/layout/logo";

/**
 * Full-screen "working" screen: a ring spinning around the logo and a short label. Shown while signing in or out,
 * which can take a couple of seconds (several round trips to the database, then the next page has to render), so the
 * person never wonders whether the click did anything. Announced once as a status for screen readers.
 * Rendered into <body>: a card with a transform or blur around the form would otherwise trap a `fixed` overlay inside it.
 */
const subscribe = () => () => undefined;

export function BusyOverlay({ label }: { label: string }) {
  // false while rendering on the server, true in the browser: no document to portal into before that.
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  if (!inBrowser) return null;
  return createPortal(
    <div role="status" aria-live="polite" className="fixed inset-0 z-[200] grid place-items-center bg-background/80 backdrop-blur-md">
      <div className="flex flex-col items-center gap-5">
        <span className="relative grid size-20 place-items-center" aria-hidden="true">
          <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-primary/20 border-t-primary" />
          <LogoIcon className="size-11" />
        </span>
        <p className="text-sm font-medium text-foreground/80">{label}</p>
      </div>
    </div>,
    document.body,
  );
}
