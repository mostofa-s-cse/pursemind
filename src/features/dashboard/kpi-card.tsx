import { Sparkline } from "@/components/charts/sparkline";
import { cn } from "@/lib/utils";

export type KpiTone = "income" | "expense" | "gold" | "neutral";

const COLOR: Record<KpiTone, string> = {
  income: "var(--income)",
  expense: "var(--expense)",
  gold: "var(--gold)",
  neutral: "var(--chart-3)",
};

/**
 * One headline number with its trend: the value, how it moved against the previous period (badge slot) and a sparkline
 * of the period behind it. Tinted by what it measures so the row can be read at a glance.
 */
export function KpiCard({
  label,
  icon,
  tone = "neutral",
  value,
  badge,
  footnote,
  spark,
  className,
}: {
  label: string;
  icon: React.ReactNode;
  tone?: KpiTone;
  value: React.ReactNode;
  badge?: React.ReactNode;
  footnote?: React.ReactNode;
  spark?: number[];
  className?: string;
}) {
  return (
    <div className={cn("panel-surface card-lift press relative flex min-w-[70%] snap-start flex-col overflow-hidden rounded-2xl border p-4 sm:min-w-64 sm:p-5 @4xl/main:min-w-0", `kpi-${tone}`, className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span
          className={cn(
            "icon-anim grid size-9 place-items-center rounded-xl [&_svg]:size-4.5",
            tone === "income" && "bg-income/14 text-income",
            tone === "expense" && "bg-expense/14 text-expense",
            tone === "gold" && "bg-gold/25 text-accent-foreground",
            tone === "neutral" && "bg-chart-3/15 text-chart-3",
          )}
        >
          {icon}
        </span>
      </div>
      <div className="mt-3 text-2xl font-semibold tracking-tight sm:text-[1.7rem]">{value}</div>
      <div className="mt-1.5 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        {badge}
        {footnote}
      </div>
      {spark && spark.length > 1 && (
        <div className="-mx-4 mt-3 -mb-4 h-12 sm:-mx-5 sm:-mb-5">
          <Sparkline data={spark} color={COLOR[tone]} height={48} className="h-full" />
        </div>
      )}
    </div>
  );
}
