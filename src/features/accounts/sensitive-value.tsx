"use client";

import { useState } from "react";
import { useT } from "next-i18next/client";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { CopyButton } from "@/components/shared/copy-button";

/** An account number shown in full, with a copy button and an eye to hide it (for shoulder-surfing, e.g. on a train). */
/** `value` is what gets copied; `display` is how it is shown (for example grouped in fours). */
export function SensitiveValue({ value, display, label }: { value: string; display?: string; label?: string }) {
  const { t } = useT("finance");
  const [shown, setShown] = useState(true);
  const masked = value.length > 4 ? `${"•".repeat(Math.min(value.length - 4, 8))} ${value.slice(-4)}` : value;
  return (
    <span className="inline-flex items-center gap-1">
      <span className="num font-medium tracking-wide">{shown ? (display ?? value) : masked}</span>
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-pressed={shown}
        aria-label={shown ? t("accounts.hide") : t("accounts.show")}
        className="grid size-8 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {shown ? <EyeOffIcon className="size-4" aria-hidden="true" /> : <EyeIcon className="size-4" aria-hidden="true" />}
      </button>
      <CopyButton value={value} label={label} />
    </span>
  );
}
