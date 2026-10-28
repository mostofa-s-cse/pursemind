import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangleIcon, BellIcon, CalendarClockIcon, HandCoinsIcon, PartyPopperIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { MarkAllReadButton, NotificationRowActions } from "@/features/notifications/notification-actions";
import { requireUser } from "@/lib/data/session";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.notifications") };
}

const ICONS = {
  budget_warning: AlertTriangleIcon,
  budget_exceeded: AlertTriangleIcon,
  bill_due: CalendarClockIcon,
  debt_due: HandCoinsIcon,
  goal_reached: PartyPopperIcon,
  system: BellIcon,
} as const;

export default async function NotificationsPage() {
  const { t, lng } = await getT("finance");
  const { supabase } = await requireUser();
  const { data } = await supabase.from("notifications").select("*").order("is_read").order("created_at", { ascending: false }).limit(100);
  const items = data ?? [];

  const params = (body: string | null) => {
    try {
      const p = JSON.parse(body ?? "{}") as Record<string, string | number>;
      return {
        name: lng === "bn" && p.nameBn ? String(p.nameBn) : String(p.name ?? ""),
        percent: p.percent,
        date: p.date ? formatDate(String(p.date), lng) : "",
        amount: p.amount !== undefined ? formatMoney(Number(p.amount), lng) : "",
      };
    } catch {
      return {};
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title={t("notifications.title")} description={t("notifications.subtitle")} actions={<MarkAllReadButton disabled={!items.some((n) => !n.is_read)} />} />
      {items.length === 0 ? (
        <EmptyState icon={<BellIcon />} title={t("notifications.empty")} description={t("notifications.emptyHint")} />
      ) : (
        <ul className="divide-y rounded-2xl border bg-card">
          {items.map((n) => {
            const Icon = ICONS[n.type as keyof typeof ICONS] ?? BellIcon;
            const urgent = n.type === "budget_exceeded";
            return (
              <li key={n.id} className={cn("flex items-start gap-3 px-3 py-3.5 sm:px-4", !n.is_read && "bg-primary/5")}>
                <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl", urgent ? "bg-expense/12 text-expense" : "bg-muted text-muted-foreground")}>
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    {!n.is_read && <span className="me-2 inline-block size-2 rounded-full bg-primary align-middle" aria-label={t("notifications.unread")} />}
                    {n.link ? (
                      <Link href={n.link} className="hover:underline">{t(n.title, params(n.body))}</Link>
                    ) : (
                      t(n.title, params(n.body))
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(n.created_at, lng)}</p>
                </div>
                <NotificationRowActions id={n.id} read={n.is_read} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
