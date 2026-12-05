"use client";

import { useSyncExternalStore } from "react";
import { useT } from "next-i18next/client";
import { EyeIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// One flag for every balance on the page: tap any hidden balance and they all show. It is not stored, so a reload hides them again.
let revealed = false;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const toggle = () => {
  revealed = !revealed;
  listeners.forEach((fn) => fn());
};

/** Hides a balance (for shoulder-surfing) until it is tapped; tap again to hide. Works inside a link without following it. */
export function PrivateAmount({ children, className, hideIcon = false }: { children: React.ReactNode; className?: string; hideIcon?: boolean }) {
  const { t } = useT("finance");
  const shown = useSyncExternalStore(subscribe, () => revealed, () => false);
  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={shown}
      aria-label={shown ? t("accounts.hide") : t("accounts.show")}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          toggle();
        }
      }}
      className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50", className)}
    >
      {shown ? (
        children
      ) : (
        <>
          <span className="num tracking-widest" aria-hidden="true">••••••</span>
          {!hideIcon && <EyeIcon className="size-[min(0.8em,1.1rem)] shrink-0 -translate-y-[0.1em] opacity-60" aria-hidden="true" />}
        </>
      )}
    </span>
  );
}
