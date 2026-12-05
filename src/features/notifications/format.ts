import { z } from "zod";

/**
 * Pure helpers shared by the notifications page and the bell panel (and their tests): keyset cursor, the message
 * text (titles are i18n keys, bodies are JSON params), and which day group a row belongs to.
 */

export type NotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
};

export const NOTIFICATION_PAGE_SIZE = 15;

/** Keyset cursor "<created_at>|<id>", base64url so it is safe to pass around. */
export const encodeCursor = (row: Pick<NotificationRow, "created_at" | "id">) => Buffer.from(`${row.created_at}|${row.id}`).toString("base64url");

export function decodeCursor(raw: string | null | undefined): { createdAt: string; id: string } | null {
  if (!raw || raw.length > 200) return null;
  try {
    const [createdAt, id] = Buffer.from(raw, "base64url").toString("utf8").split("|");
    const ok = z.iso.datetime({ offset: true }).safeParse(createdAt).success && z.uuid().safeParse(id).success;
    return ok ? { createdAt, id } : null;
  } catch {
    return null;
  }
}

export const listNotificationsSchema = z.object({
  cursor: z.string().max(200).nullish(),
  unreadOnly: z.boolean().optional().default(false),
});

/** Parameters for the message template; a body that is not JSON is ignored, never shown raw. */
export function messageParams(body: string | null, lng: string, fmt: { date: (iso: string) => string; money: (n: number) => string }) {
  try {
    const p = JSON.parse(body ?? "{}") as Record<string, string | number>;
    if (!p || typeof p !== "object") return {};
    return {
      name: lng === "bn" && p.nameBn ? String(p.nameBn) : String(p.name ?? ""),
      percent: p.percent,
      date: p.date ? fmt.date(String(p.date)) : "",
      from: p.from ? fmt.date(String(p.from)) : "",
      to: p.to ? fmt.date(String(p.to)) : "",
      amount: p.amount !== undefined ? fmt.money(Number(p.amount)) : "",
    };
  } catch {
    return {};
  }
}

export type Tone = "expense" | "warning" | "info" | "success" | "neutral";
export const TONES: Record<string, Tone> = {
  budget_exceeded: "expense",
  budget_warning: "warning",
  bill_due: "info",
  debt_due: "warning",
  todo_due: "warning",
  goal_reached: "success",
  summary: "info",
  ai_summary: "success",
  system: "neutral",
};
export const toneOf = (type: string): Tone => TONES[type] ?? "neutral";

/** "today" / "yesterday" / "earlier", in the user's time zone (Asia/Dhaka for this app). */
export function dayGroup(iso: string, now = new Date(), timeZone = "Asia/Dhaka"): "today" | "yesterday" | "earlier" {
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone });
  const today = day(now);
  const yesterday = day(new Date(now.getTime() - 86_400_000));
  const d = day(new Date(iso));
  return d === today ? "today" : d === yesterday ? "yesterday" : "earlier";
}

/** Short relative time ("5 min ago", "3 days ago"), localized; falls back to the date after a week. */
export function relativeTime(iso: string, lng: string, now = new Date()): string | null {
  const diff = (new Date(iso).getTime() - now.getTime()) / 1000;
  const abs = Math.abs(diff);
  if (abs >= 7 * 86_400) return null;
  const rtf = new Intl.RelativeTimeFormat(lng === "bn" ? "bn-BD" : "en", { numeric: "auto", style: "short" });
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86_400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86_400), "day");
}
