"use client";

import { useEffect } from "react";
import { useT } from "next-i18next/client";
import { AlertTriangleIcon, RotateCcwIcon, WifiOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";
import { isNetworkError } from "@/lib/net/guard";

/** Catches render/data errors under the root layout so a failure shows a recoverable screen, not a blank page or a retry loop. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useT("common");
  useEffect(() => {
    console.error("[route error]", error.digest ?? error.message);
  }, [error]);

  // Offline, or the request never reached the server: say so, instead of blaming our side.
  const offline = isNetworkError(error);
  const Icon = offline ? WifiOffIcon : AlertTriangleIcon;

  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <div className="max-w-md space-y-5 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-destructive/12 text-destructive">
          <Icon className="size-7" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold">{t(offline ? "errors.pageOfflineTitle" : "errors.pageTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t(offline ? "errors.pageOfflineBody" : "errors.pageBody")}</p>
          {error.digest && <p className="num text-xs text-muted-foreground">ref: {error.digest}</p>}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button size="lg" onClick={reset}>
            <RotateCcwIcon aria-hidden="true" />
            {t("actions.retry")}
          </Button>
          <form action={signOut}>
            <Button type="submit" size="lg" variant="outline">
              {t("errors.signInAgain")}
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}
