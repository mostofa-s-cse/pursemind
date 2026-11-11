"use client";

import { toast } from "sonner";
import { guard } from "@/lib/net/guard";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { ArrowRightIcon, BellIcon, CheckCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { markAllRead } from "./actions";
import { ALL_READ_EVENT, NotificationList } from "./notification-list";
import { NotificationSound } from "./notification-sound";

/**
 * Header bell: opens a panel with the latest notifications (more load as you scroll), "mark all as read" and a link to
 * the full page. The list is fetched each time the panel opens, so it is never stale.
 */
export function NotificationBell({ unread }: { unread: number }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const [pending, startTransition] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);

  const readAll = () =>
    startTransition(async () => {
      const res = await guard(() => markAllRead());
      if (!res.ok) return void toast.error(tc(res.error));
      window.dispatchEvent(new Event(ALL_READ_EVENT));
      setVersion((v) => v + 1);
      router.refresh();
    });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <NotificationSound unread={unread} />
      <PopoverTrigger
        render={
          <Button variant="ghost" size="icon-lg" className="relative max-[379px]:size-8" aria-label={`${tc("nav.notifications")}${unread ? ` (${unread})` : ""}`} />
        }
      >
        <BellIcon className={unread > 0 ? "bell-ring size-[1.1rem]" : "size-[1.1rem]"} aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -end-1 -top-1 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-destructive px-1 text-[0.65rem] font-semibold leading-none text-white shadow-[0_2px_6px_-1px_rgb(0_0_0/0.35)]">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-[min(24rem,calc(100vw-1.5rem))] gap-0 overflow-hidden rounded-2xl p-0 shadow-[0_24px_60px_-28px_oklch(0.2_0.05_258/0.45)]">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <p className="font-semibold">{t("notifications.title")}</p>
            {unread > 0 && (
              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[0.7rem] font-semibold text-primary">{t("notifications.newCount", { count: unread })}</span>
            )}
          </div>
          <Button variant="ghost" size="sm" className="h-8 gap-1.5 px-2 text-xs" disabled={!unread || pending} onClick={readAll}>
            <CheckCheckIcon className="size-3.5" aria-hidden="true" />
            {t("notifications.markAll")}
          </Button>
        </div>

        <div ref={scroller} className="max-h-[min(28rem,65dvh)] overflow-y-auto overscroll-contain p-1.5">
          {open && <NotificationList key={version} variant="panel" scrollRoot={scroller} onNavigate={() => setOpen(false)} />}
        </div>

        <Link
          href="/notifications"
          onClick={() => setOpen(false)}
          className="flex items-center justify-center gap-1.5 border-t bg-muted/40 px-4 py-3 text-sm font-medium text-primary transition-colors hover:bg-muted"
        >
          {t("notifications.seeAll")}
          <ArrowRightIcon className="size-4 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </PopoverContent>
    </Popover>
  );
}
