"use client";

import { useEffect, useState } from "react";
import { useT } from "next-i18next/client";
import { CheckIcon, WifiOffIcon } from "lucide-react";

type State = "online" | "offline" | "restored";

/** A small pill at the bottom of the screen while the browser is offline, and a short "back online" once it returns. */
export function ConnectionStatus() {
  const { t } = useT("common");
  const [state, setState] = useState<State>("online");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const offline = () => {
      clearTimeout(timer);
      setState("offline");
    };
    const online = () => {
      setState("restored");
      timer = setTimeout(() => setState("online"), 3000);
    };
    if (!navigator.onLine) offline();
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, []);

  if (state === "online") return null;
  const offline = state === "offline";
  return (
    <div role={offline ? "alert" : "status"} className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex justify-center px-4 lg:bottom-5">
      <div
        className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border bg-popover px-4 py-3 text-popover-foreground shadow-[0_18px_50px_-24px_oklch(0.15_0.05_258/0.45)] ${offline ? "border-warning/45" : "border-income/35"}`}
      >
        {offline ? <WifiOffIcon className="size-5 shrink-0 text-warning" aria-hidden="true" /> : <CheckIcon className="size-5 shrink-0 text-income" aria-hidden="true" />}
        <div className="text-sm leading-snug">
          <p className="font-medium">{offline ? t("errors.offlineTitle") : t("errors.backOnline")}</p>
          {offline && <p className="text-xs text-muted-foreground">{t("errors.offlineBody")}</p>}
        </div>
      </div>
    </div>
  );
}
