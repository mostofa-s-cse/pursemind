"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { CheckCheckIcon, CheckIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteNotification, markAllRead, markRead } from "./actions";

export function MarkAllReadButton({ disabled }: { disabled: boolean }) {
  const { t } = useT("finance");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button variant="outline" size="lg" disabled={disabled || pending} onClick={() => startTransition(async () => { await markAllRead(); router.refresh(); })}>
      <CheckCheckIcon aria-hidden="true" />
      {t("notifications.markAll")}
    </Button>
  );
}

export function NotificationRowActions({ id, read }: { id: string; read: boolean }) {
  const { t } = useT("finance");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<unknown>) => startTransition(async () => { await fn(); router.refresh(); });
  return (
    <div className="flex shrink-0 gap-0.5">
      {!read && (
        <Button variant="ghost" size="icon-sm" disabled={pending} aria-label={t("notifications.markRead")} onClick={() => run(() => markRead(id))}>
          <CheckIcon />
        </Button>
      )}
      <Button variant="ghost" size="icon-sm" disabled={pending} aria-label={t("notifications.dismiss")} onClick={() => run(() => deleteNotification(id))}>
        <XIcon />
      </Button>
    </div>
  );
}
