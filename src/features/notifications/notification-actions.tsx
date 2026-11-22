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
    <Button variant="outline" size="sm" className="h-9 gap-1.5 rounded-full border-[#0b7a5c]/35 bg-[#0b7a5c]/10 px-4 text-xs font-semibold text-[#0b7a5c] hover:bg-[#0b7a5c]/18 hover:text-[#0b7a5c] dark:border-[#3dd6a0]/35 dark:bg-[#3dd6a0]/12 dark:text-[#6fe3b9] dark:hover:bg-[#3dd6a0]/20 dark:hover:text-[#6fe3b9]" disabled={disabled || pending} onClick={() => startTransition(async () => { const r = await guard(() => markAllRead()); if (!r.ok) return void toast.error(t(r.error)); window.dispatchEvent(new Event(ALL_READ_EVENT)); router.refresh(); })}>
      <CheckCheckIcon aria-hidden="true" />
      {t("notifications.markAll")}
    </Button>
  );
}
