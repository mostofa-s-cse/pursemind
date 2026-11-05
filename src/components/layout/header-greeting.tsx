"use client";

import { useSyncExternalStore } from "react";
import { useT } from "next-i18next/client";
import { greetingKey } from "@/lib/data/dashboard-insights";

/** Re-check the clock every minute and when the tab comes back, so the hello changes by itself as the day goes on. */
function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 60_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/** Two-line hello for the phone header ("Good morning" over the name), using the device's own hour. */
export function HeaderGreeting({ name }: { name: string }) {
  const { t } = useT("common");
  // The server has no idea of the person's time zone: render the neutral line first, then the real hour on the client.
  const hour = useSyncExternalStore(subscribe, () => new Date().getHours(), () => -1);
  const key = hour < 0 ? "night" : greetingKey(hour);
  return (
    <span className="min-w-0 leading-tight">
      <span className="block truncate text-sm text-muted-foreground">{t(`greet.${key}`)}</span>
      <span className="block truncate text-lg font-semibold">{name.split(" ")[0]}</span>
    </span>
  );
}
