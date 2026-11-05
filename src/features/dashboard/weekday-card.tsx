import { Amount } from "@/components/shared/amount";
import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { Panel } from "./stat-card";

/** Average spending for each weekday as horizontal bars, the busiest one highlighted. Pairs with the heatmap beside it. */
export async function WeekdayCard({ averages }: { averages: { index: number; avg: number }[] }) {
  const { t, lng } = await getT("finance");
  const name = new Intl.DateTimeFormat(lng === "bn" ? "bn-BD" : "en-US", { weekday: "long", timeZone: "UTC" });
  // 2026-01-03 is a Saturday, the first column of the heatmap.
  const label = (i: number) => name.format(new Date(Date.UTC(2026, 0, 3 + i)));
  const max = Math.max(...averages.map((a) => a.avg), 0);
  const top = max > 0 ? averages.find((a) => a.avg === max)?.index : undefined;

  return (
    <Panel title={t("dashboard.weekday.title")} className="h-full">
      <p className="-mt-3 mb-4 text-xs text-muted-foreground">{t("dashboard.weekday.subtitle")}</p>
      <ul className="space-y-2.5">
        {averages.map((a) => (
          <li key={a.index} className="grid grid-cols-[4.75rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <span className={cn("truncate", a.index === top ? "font-semibold" : "text-muted-foreground")}>{label(a.index)}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <span
                className="bar-grow block h-full rounded-full"
                style={{
                  width: max > 0 ? `${Math.max((a.avg / max) * 100, a.avg > 0 ? 3 : 0)}%` : "0%",
                  backgroundImage: a.index === top ? "linear-gradient(90deg, color-mix(in oklch, var(--expense) 70%, white), var(--expense))" : "linear-gradient(90deg, color-mix(in oklch, var(--chart-3) 55%, white), var(--chart-3))",
                }}
              />
            </span>
            <span className="num w-20 text-end text-xs">
              <Amount value={a.avg} locale={lng} className={cn("font-medium", a.index === top && "text-expense")} />
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
