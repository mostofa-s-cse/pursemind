"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useT } from "next-i18next/client";
import { Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { guard } from "@/lib/net/guard";
import { signInWithGoogle } from "./actions";

const GoogleMark = () => (
  <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
    <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
    <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.5 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.8V6.5H1.4a12 12 0 0 0 0 11z" />
    <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.5l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" />
  </svg>
);

export function GoogleButton({ next, signup = false }: { next?: string; signup?: boolean }) {
  const { t } = useT("auth");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="h-11 w-full rounded-xl text-sm font-semibold"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await guard(() => signInWithGoogle(next));
            if (res?.error) setError(res.error);
          })
        }
      >
        {pending ? <Loader2Icon className="size-4 animate-spin" aria-hidden="true" /> : <GoogleMark />}
        {t("google.continue")}
      </Button>
      {signup && (
        <p className="text-center text-xs leading-snug text-muted-foreground">
          {t("google.consent")
            .split(/(\[terms\]|\[privacy\])/)
            .map((part, i) =>
              part === "[terms]" ? (
                <Link key={i} href="/terms?from=signup" target="_blank" className="font-medium text-foreground underline underline-offset-2">
                  {t("signup.termsLink")}
                </Link>
              ) : part === "[privacy]" ? (
                <Link key={i} href="/privacy?from=signup" target="_blank" className="font-medium text-foreground underline underline-offset-2">
                  {t("signup.privacyLink")}
                </Link>
              ) : (
                part
              ),
            )}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {t(error)}
        </p>
      )}
      <p className="flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">{t("google.or")}</p>
    </div>
  );
}
