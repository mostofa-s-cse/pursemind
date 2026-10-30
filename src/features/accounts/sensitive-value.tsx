"use client";

import { useState } from "react";
import { useT } from "next-i18next/client";
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { toast } from "sonner";

/** An account number shown in full, with a copy button and an eye to hide it (for shoulder-surfing, e.g. on a train). */
export function SensitiveValue({ value }: { value: string }) {
  const { t } = useT("finance");
  const [shown, setShown] = useState(true);
  const [copied, setCopied] = useState(false);
  const masked = value.length > 4 ? `${"•".repeat(Math.min(value.length - 4, 8))} ${value.slice(-4)}` : value;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(t("accounts.copied"));
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: the value is still on screen to select by hand */
    }
  };

  const btn = "grid size-8 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <span className="inline-flex items-center gap-1">
      <span className="num font-medium tracking-wide">{shown ? value : masked}</span>
      <button type="button" className={btn} onClick={() => setShown((v) => !v)} aria-pressed={shown} aria-label={shown ? t("accounts.hide") : t("accounts.show")}>
        {shown ? <EyeOffIcon className="size-4" aria-hidden="true" /> : <EyeIcon className="size-4" aria-hidden="true" />}
      </button>
      <button type="button" className={btn} onClick={copy} aria-label={t("accounts.copy")}>
        {copied ? <CheckIcon className="size-4 text-income" aria-hidden="true" /> : <CopyIcon className="size-4" aria-hidden="true" />}
      </button>
    </span>
  );
}
