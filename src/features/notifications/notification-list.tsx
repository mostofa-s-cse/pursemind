"use client";

import { toast } from "sonner";
import { guard } from "@/lib/net/guard";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "next-i18next/client";
import { AlertTriangleIcon, BarChart3Icon, BellIcon, CalendarClockIcon, CheckIcon, HandCoinsIcon, ListChecksIcon, Loader2Icon, PartyPopperIcon, SparklesIcon, XIcon, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { deleteNotification, listNotifications, markRead } from "./actions";
import { dayGroup, messageParams, relativeTime, toneOf, type NotificationRow, type Tone } from "./format";

const ICONS: Record<string, LucideIcon> = {
  budget_warning: AlertTriangleIcon,
  budget_exceeded: AlertTriangleIcon,
  bill_due: CalendarClockIcon,
  debt_due: HandCoinsIcon,
  todo_due: ListChecksIcon,
  goal_reached: PartyPopperIcon,
  summary: BarChart3Icon,
  ai_summary: SparklesIcon,
  system: BellIcon,
};

const TONE_CLASS: Record<Tone, string> = {
  expense: "bg-expense/12 text-expense",
  warning: "bg-warning/15 text-[color-mix(in_oklch,var(--warning)_75%,var(--foreground))]",
  info: "bg-chart-3/12 text-chart-3",
  success: "bg-income/12 text-income",
  neutral: "bg-muted text-muted-foreground",
};

// Page variant: a solid gradient icon tile per kind (the bell panel keeps the soft tint above).
const TONE_TILE: Record<Tone, [string, string]> = {
  expense: ["#f0624d", "#a62b4a"],
  warning: ["#f0a23d", "#b3591f"],
  info: ["#4f6ff0", "#2c3fa8"],
  success: ["#1fb584", "#0b6b52"],
  neutral: ["#8a97ad", "#5a6780"],
};

type Page = { rows: NotificationRow[]; next: string | null };

/** Fired after "mark all as read" so lists already on screen update without reloading their pages. */
export const ALL_READ_EVENT = "notifications:all-read";

/**
 * Notification feed used by the page and by the bell panel. Loads the first page itself when not given one, then
 * fetches the next page as the end of the list scrolls into view. Opening a row marks it read.
 */
export function NotificationList({
  initial,
  unreadOnly = false,
  variant,
  scrollRoot,
  onNavigate,
}: {
  initial?: Page;
  unreadOnly?: boolean;
  variant: "page" | "panel";
  /** Scrolling element for the panel; the page scrolls the window. */
  scrollRoot?: React.RefObject<HTMLElement | null>;
  onNavigate?: () => void;
}) {
  const { t, i18n } = useT("finance");
  const lng = i18n.language;
  const router = useRouter();
  const [rows, setRows] = useState<NotificationRow[]>(initial?.rows ?? []);
  const [next, setNext] = useState<string | null>(initial ? initial.next : null);
  const [loading, setLoading] = useState(!initial);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(!!initial && !initial.next);
  const [, startTransition] = useTransition();
  const sentinel = useRef<HTMLLIElement>(null);
  const busy = useRef(false);

  const load = useCallback(
    async (cursor: string | null) => {
      if (busy.current) return;
      busy.current = true;
      setLoading(true);
      setFailed(false);
      const res = await guard(() => listNotifications({ cursor, unreadOnly }));
      busy.current = false;
      setLoading(false);
      if (!res.ok) return setFailed(true);
      setRows((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...(cursor ? prev : []), ...res.data!.rows.filter((r) => !cursor || !seen.has(r.id))];
      });
      setNext(res.data!.next);
      setDone(!res.data!.next);
    },
    [unreadOnly],
  );

  // First page when none was rendered on the server.
  useEffect(() => {
    if (initial) return;
    const id = setTimeout(() => void load(null), 0);
    return () => clearTimeout(id);
  }, [initial, load]);

  useEffect(() => {
    const onAllRead = () => setRows((r) => (unreadOnly ? [] : r.map((n) => ({ ...n, is_read: true }))));
    window.addEventListener(ALL_READ_EVENT, onAllRead);
    return () => window.removeEventListener(ALL_READ_EVENT, onAllRead);
  }, [unreadOnly]);

  // Infinite scroll: fetch the next page when the sentinel at the end comes into view.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || done || failed) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && next && void load(next), {
      root: scrollRoot?.current ?? null,
      rootMargin: "120px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [next, done, failed, load, scrollRoot]);

  const fmt = { date: (d: string) => formatDate(d, lng), money: (n: number) => formatMoney(n, lng) };
  const text = (n: NotificationRow) => t(n.title, messageParams(n.body, lng, fmt));

  const setRead = (id: string) => setRows((r) => r.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  const open = (n: NotificationRow) => {
    if (!n.is_read) {
      setRead(n.id);
      startTransition(async () => {
        const r = await guard(() => markRead(n.id));
        if (!r.ok) toast.error(t(r.error));
        router.refresh();
      });
    }
    onNavigate?.();
  };
  const dismiss = (id: string) => {
    setRows((r) => r.filter((n) => n.id !== id));
    startTransition(async () => {
      const r = await guard(() => deleteNotification(id));
      if (!r.ok) toast.error(t(r.error));
      router.refresh();
    });
  };

  if (!loading && !failed && rows.length === 0) {
    return (
      <div className={cn("grid place-items-center gap-2 px-6 text-center", variant === "panel" ? "py-10" : "py-16")}>
        <span className="grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground">
          <BellIcon className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium">{unreadOnly ? t("notifications.emptyUnread") : t("notifications.empty")}</p>
        {!unreadOnly && <p className="max-w-xs text-xs text-muted-foreground">{t("notifications.emptyHint")}</p>}
      </div>
    );
  }

  // Day header above the first row of each group (page only).
  const headers = rows.map((n, i) => (variant === "page" && (i === 0 || dayGroup(rows[i - 1].created_at) !== dayGroup(n.created_at)) ? dayGroup(n.created_at) : null));

  return (
    <ul className={cn(variant === "page" && "space-y-2.5")} aria-busy={loading}>
      {rows.map((n, i) => {
        const Icon = ICONS[n.type] ?? BellIcon;
        const header = headers[i];
        const when = relativeTime(n.created_at, lng) ?? formatDate(n.created_at, lng);
        const body = (
          <>
            {variant === "page" ? (
              <span
                className="grid size-11 shrink-0 place-items-center rounded-2xl text-white shadow-sm"
                style={{ background: `linear-gradient(145deg, ${TONE_TILE[toneOf(n.type)][0]}, ${TONE_TILE[toneOf(n.type)][1]})` }}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
            ) : (
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", TONE_CLASS[toneOf(n.type)])}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className={cn("block text-sm leading-snug", n.is_read ? "text-muted-foreground" : "font-medium text-foreground")}>{text(n)}</span>
              <time dateTime={n.created_at} className="mt-0.5 block text-xs text-muted-foreground">
                {when}
              </time>
            </span>
            {!n.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label={t("notifications.unread")} />}
          </>
        );
        const rowClass = cn(
          "flex min-w-0 flex-1 items-start gap-3 rounded-xl text-start outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
          variant === "panel" ? "px-2.5 py-2.5 hover:bg-muted" : "px-1 py-1",
        );
        return (
          <li key={n.id} className={cn(variant === "page" && "group/row")}>
            {header && (
              <p className="font-display mb-2 mt-3 px-1 text-sm font-bold tracking-tight first:mt-0">
                {t(`notifications.${header}`)}
              </p>
            )}
            <div
              className={cn(
                "flex items-start gap-2",
                variant === "page" && cn("card-lift relative overflow-hidden rounded-2xl border bg-card px-3 py-3 sm:px-4", !n.is_read && "border-primary/30 bg-primary/[0.05]"),
              )}
            >
              {variant === "page" && !n.is_read && <span className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-[#1fb584] to-[#0b6b52]" aria-hidden="true" />}
              {n.link ? (
                <Link href={n.link} onClick={() => open(n)} className={rowClass}>
                  {body}
                </Link>
              ) : (
                <button type="button" onClick={() => open(n)} className={rowClass}>
                  {body}
                </button>
              )}
              {variant === "page" && (
                <div className="flex shrink-0 gap-0.5 self-center">
                  {!n.is_read && (
                    <Button variant="ghost" size="icon-sm" aria-label={t("notifications.markRead")} onClick={() => open(n)}>
                      <CheckIcon className="text-primary" />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon-sm" aria-label={t("notifications.dismiss")} onClick={() => dismiss(n.id)}>
                    <XIcon className="text-destructive" />
                  </Button>
                </div>
              )}
            </div>
          </li>
        );
      })}

      <li ref={sentinel} className="px-4 py-3 text-center text-xs text-muted-foreground" aria-live="polite">
        {loading ? (
          <span className="inline-flex items-center gap-2">
            <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" />
            {t("notifications.loadingMore")}
          </span>
        ) : failed ? (
          <span className="inline-flex items-center gap-2">
            {t("notifications.loadError")}
            <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => void load(rows.length ? next : null)}>
              {t("notifications.retry")}
            </Button>
          </span>
        ) : done && rows.length > NOTIFICATION_HINT_MIN ? (
          t("notifications.end")
        ) : null}
      </li>
    </ul>
  );
}

/** Below this many rows the "that's everything" line is noise. */
const NOTIFICATION_HINT_MIN = 6;
