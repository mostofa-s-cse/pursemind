"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ActionResult } from "@/types/domain";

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
      const res = await action();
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
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{title ?? t("confirm.title")}</DialogTitle>
            <DialogDescription>{description ?? t("confirm.deleteBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" onClick={() => setOpen(false)}>
              {t("actions.cancel")}
            </Button>
            <Button type="button" variant="destructive" size="lg" disabled={pending} onClick={run}>
              {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
              {confirmLabel ?? t("actions.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
