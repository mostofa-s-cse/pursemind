"use client";

import { useT } from "next-i18next/client";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTransactionForm } from "./transaction-form";

export function AddTransactionButton({
  variant = "default",
  className,
  defaults,
  iconOnly = false,
}: {
  variant?: "default" | "outline" | "secondary";
  className?: string;
  defaults?: Parameters<ReturnType<typeof useTransactionForm>["openCreate"]>[0];
  iconOnly?: boolean;
}) {
  const { t } = useT("finance");
  const { openCreate } = useTransactionForm();
  return (
    <Button variant={variant} size="lg" className={className} onClick={() => openCreate(defaults)} aria-label={iconOnly ? t("transactions.add") : undefined}>
      <PlusIcon aria-hidden="true" />
      {!iconOnly && t("transactions.add")}
    </Button>
  );
}

/** Center action in the mobile bottom bar. */
export function MobileAddFab() {
  const { t } = useT("finance");
  const { openCreate } = useTransactionForm();
  return (
    <button
      type="button"
      onClick={() => openCreate()}
      aria-label={t("transactions.add")}
      className="press -mt-7 mx-1 grid size-14 place-items-center rounded-full bg-primary text-white shadow-[0_8px_20px_-6px_color-mix(in_oklch,var(--primary)_60%,transparent)] ring-[5px] ring-background/80 dark:ring-white/10"
    >
      <PlusIcon className="size-6" aria-hidden="true" />
    </button>
  );
}
