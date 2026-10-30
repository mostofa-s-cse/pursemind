"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/types/domain";
import { ConfirmDialog } from "./confirm-dialog";

/** Destructive action behind a confirmation dialog. Runs a server action, toasts, optionally redirects. */
export function ConfirmButton({
  label,
  title,
  description,
  confirmLabel,
  action,
  redirectTo,
  variant = "destructive",
  size = "lg",
  iconOnly,
  children,
}: {
  label: string;
  title?: string;
  description?: string;
  confirmLabel?: string;
  action: () => Promise<ActionResult>;
  redirectTo?: string;
  variant?: "destructive" | "outline" | "ghost" | "secondary";
  size?: "lg" | "sm" | "icon-sm" | "icon";
  iconOnly?: boolean;
  children?: React.ReactNode;
}) {
  const { t } = useT("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      const res = await guard(() => action());
      if (res.ok) {
        toast.success(t("state.deleted"));
        setOpen(false);
        if (redirectTo) router.push(redirectTo);
        else router.refresh();
      } else {
        toast.error(t(res.error));
      }
    });

  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={() => setOpen(true)} aria-label={iconOnly ? label : undefined}>
        {children}
        {!iconOnly && label}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title ?? t("confirm.title")}
        description={description ?? t("confirm.deleteBody")}
        confirmLabel={confirmLabel}
        pending={pending}
        onConfirm={run}
      />
    </>
  );
}
