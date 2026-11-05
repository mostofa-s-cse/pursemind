import { getT } from "@/i18n/server";
import { Amount } from "@/components/shared/amount";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { HeatCell } from "@/lib/data/dashboard-insights";
import { cn } from "@/lib/utils";
import { Panel } from "./stat-card";

/**
 * A calendar heatmap of daily spending: one column per week (Saturday first, like the calendar page), one square per
 * day, darker means more. Shows the heavy days and the quiet stretches at a glance. Every square carries its day and
 * amount as tooltip and accessible name. One grid holds the weekday labels, month labels and squares, so rows line up.
 */
export async function SpendHeatmap({ weeks, total }: { weeks: HeatCell[][]; total: number }) {
  const { t, lng } = await getT("finance");
  const intl = lng === "bn" ? "bn-BD" : "en-US";
  const weekday = new Intl.DateTimeFormat(intl, { weekday: "narrow", timeZone: "UTC" });
  const month = new Intl.DateTimeFormat(intl, { month: "short", timeZone: "UTC" });
  const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
  // 2026-01-03 is a Saturday: a week from there gives the narrow weekday names in display order.
  const labels = [0, 1, 2, 3, 4, 5, 6].map((i) => weekday.format(new Date(Date.UTC(2026, 0, 3 + i))));
  const spent = weeks.flat().filter((c) => !c.future && c.value > 0);
  const busiest = spent.reduce<HeatCell | null>((b, c) => (!b || c.value > b.value ? c : b), null);
  const summary = busiest
    ? t("dashboard.heatmap.summary", { count: spent.length, date: formatDate(busiest.date, lng, "medium"), amount: formatMoney(busiest.value, lng) })
    : t("dashboard.heatmap.noneAtAll");
  const describe = (c: HeatCell) => `${formatDate(c.date, lng, "medium")}: ${c.value > 0 ? formatMoney(c.value, lng) : t("dashboard.heatmap.none")}`;

  return (
    <Panel title={t("dashboard.heatmap.title")} className="panel-surface h-full">
      <p className="-mt-3 mb-4 text-xs text-muted-foreground">{t("dashboard.heatmap.subtitle")}</p>
      <p className="sr-only">{summary}</p>
      <div aria-hidden="true" className="mx-auto grid max-w-md gap-1" style={{ gridTemplateColumns: `auto repeat(${weeks.length}, minmax(0, 1fr))` }}>
        {weeks.map((col, w) => {
          const m = utc(col[0].date).getUTCMonth();
          const newMonth = w === 0 || m !== utc(weeks[w - 1][0].date).getUTCMonth();
          return (
            <span key={`m-${col[0].date}`} aria-hidden="true" className="whitespace-nowrap text-[0.65rem] leading-none text-muted-foreground" style={{ gridColumn: w + 2, gridRow: 1 }}>
              {newMonth ? month.format(utc(col[0].date)) : ""}
            </span>
          );
        })}
        {labels.map((l, d) => (
          <span key={`l-${d}`} aria-hidden="true" className="grid place-items-center pe-1.5 text-[0.65rem] text-muted-foreground" style={{ gridColumn: 1, gridRow: d + 2 }}>
            {d % 2 === 0 ? l : ""}
          </span>
        ))}
        {weeks.flatMap((col, w) =>
          col.map((c, d) => (
            <span
              key={c.date}
              title={c.future ? undefined : describe(c)}
              className={cn("aspect-square w-full rounded-[0.3rem]", c.future ? "bg-transparent" : `pop-in heat-${c.level}`)}
              style={{ gridColumn: w + 2, gridRow: d + 2, "--d": `${Math.min(w * 22 + d * 8, 700)}ms` } as React.CSSProperties}
            />
          )),
        )}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span className="num">
          <Amount value={total} locale={lng} className="font-medium" />
        </span>
        <span className="flex items-center gap-1.5" aria-hidden="true">
          {t("dashboard.heatmap.less")}
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className={cn("size-3 rounded-[0.25rem]", `heat-${l}`)} />
          ))}
          {t("dashboard.heatmap.more")}
        </span>
      </div>
    </Panel>
  );
}
