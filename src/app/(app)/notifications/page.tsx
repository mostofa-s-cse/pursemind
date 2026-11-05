import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { listNotifications } from "@/features/notifications/actions";
import { MarkAllReadButton } from "@/features/notifications/notification-actions";
import { NotificationList } from "@/features/notifications/notification-list";
import { requireUser } from "@/lib/data/session";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.notifications") };
}

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { t } = await getT("finance");
  const { supabase } = await requireUser();
  const unreadOnly = (await searchParams).filter === "unread";

  const [first, unread] = await Promise.all([
    listNotifications({ unreadOnly }),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("is_read", false),
  ]);
  const unreadCount = unread.count ?? 0;
  const initial = first.ok ? first.data! : { rows: [], next: null };

  const tab = (active: boolean) =>
    cn(
      "inline-flex h-9 items-center gap-1.5 rounded-xl border px-4 text-sm font-medium backdrop-blur-md transition-all active:scale-95",
      active
        ? "border-primary bg-primary text-primary-foreground shadow-sm dark:border-primary"
        : "border-foreground/10 bg-foreground/[0.04] text-muted-foreground hover:text-foreground dark:border-white/10 dark:bg-white/[0.06]",
    );

  return (
    <div className="space-y-5">
      <PageHeader title={t("notifications.title")} description={t("notifications.subtitle")} />

      <section className="overflow-hidden rounded-2xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-3 py-2.5 sm:px-4">
          <nav aria-label={t("notifications.title")} className="flex gap-2">
            <Link href="/notifications" className={tab(!unreadOnly)} aria-current={!unreadOnly ? "page" : undefined}>
              {t("notifications.all")}
            </Link>
            <Link href="/notifications?filter=unread" className={tab(unreadOnly)} aria-current={unreadOnly ? "page" : undefined}>
              {t("notifications.unread")}
              {unreadCount > 0 && <span className="num rounded-full bg-primary px-1.5 text-[0.65rem] font-semibold leading-4 text-primary-foreground">{unreadCount}</span>}
            </Link>
          </nav>
          <MarkAllReadButton disabled={unreadCount === 0} />
        </div>

        {/* Keyed by filter so switching tabs starts a fresh list. */}
        <NotificationList key={unreadOnly ? "unread" : "all"} variant="page" initial={initial} unreadOnly={unreadOnly} />
      </section>
    </div>
  );
}
