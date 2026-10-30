"use client";

import { toast } from "sonner";
import { guard } from "@/lib/net/guard";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { CheckCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { markAllRead } from "./actions";
import { ALL_READ_EVENT } from "./notification-list";

export function MarkAllReadButton({ disabled }: { disabled: boolean }) {
  const { t } = useT("finance");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" disabled={disabled || pending} onClick={() => startTransition(async () => { const r = await guard(() => markAllRead()); if (!r.ok) return void toast.error(t(r.error)); window.dispatchEvent(new Event(ALL_READ_EVENT)); router.refresh(); })}>
      <CheckCheckIcon aria-hidden="true" />
      {t("notifications.markAll")}
    </Button>
  );
}
