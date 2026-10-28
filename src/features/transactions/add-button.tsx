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
      className="-mt-6 grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background transition-transform active:scale-95"
    >
      <PlusIcon className="size-6" aria-hidden="true" />
    </button>
  );
}
