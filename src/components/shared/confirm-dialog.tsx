"use client";

import { useT } from "next-i18next/client";
import { Loader2Icon, TriangleAlertIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

/**
 * "Are you sure?" dialog on shadcn's AlertDialog, shared by every delete in the app. Controlled: the caller owns `open`
 * and runs the action in `onConfirm`. Focus starts on Cancel (the safe choice) and Escape or a click outside cancels.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  pending = false,
  destructive = true,
  icon,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  pending?: boolean;
  destructive?: boolean;
  icon?: React.ReactNode;
  onConfirm: () => void;
}) {
  const { t } = useT("common");
  return (
    <AlertDialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className={cn(destructive ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary")}>
            {icon ?? <TriangleAlertIcon aria-hidden="true" />}
          </AlertDialogMedia>
          <div>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="lg" disabled={pending}>
            {t("actions.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            size="lg"
            disabled={pending}
            onClick={onConfirm}
            className={cn(destructive && "bg-destructive text-white shadow-[0_8px_20px_-12px_var(--destructive)] hover:bg-destructive/90 focus-visible:ring-destructive/30")}
          >
            {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
            {confirmLabel ?? t("actions.delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
