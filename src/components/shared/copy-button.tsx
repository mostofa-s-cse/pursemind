"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "next-i18next/client";
import { CheckIcon, CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/** A small icon button that copies `value` to the clipboard and says so. `label` names what is copied, for screen readers. */
export function CopyButton({ value, label, className }: { value: string; label?: string; className?: string }) {
  const { t } = useT("finance");
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(t("accounts.copied"));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error(t("accounts.copyFailed")); // clipboard blocked (permissions or an insecure page)
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label ? `${t("accounts.copy")}: ${label}` : t("accounts.copy")}
      className={cn("grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50", className)}
    >
      {copied ? <CheckIcon className="size-4 text-income" aria-hidden="true" /> : <CopyIcon className="size-4" aria-hidden="true" />}
    </button>
  );
}
