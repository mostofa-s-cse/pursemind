import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from "lucide-react";
import { formatDeltaPct } from "@/lib/data/dashboard-insights";
import { cn } from "@/lib/utils";

/**
 * "+12.5%" or "-8%" against the previous period. `goodWhen` says which direction is good news (more income is good,
 * more spending is not), so the colour means the same thing everywhere. The arrow and sign carry it too, never colour alone.
 */
export function DeltaBadge({
  change,
  goodWhen,
  locale,
  newLabel,
  className,
}: {
  change: number | null;
  goodWhen: "up" | "down";
  locale: string;
  newLabel?: string;
  className?: string;
}) {
  if (change === null) {
    return newLabel ? <span className={cn("rounded-full bg-muted px-2 py-0.5 text-[0.7rem] font-medium text-muted-foreground", className)}>{newLabel}</span> : null;
  }
  const flat = Math.abs(change) < 0.05;
  const up = change > 0;
  const good = flat ? null : up === (goodWhen === "up");
  const Icon = flat ? MinusIcon : up ? ArrowUpRightIcon : ArrowDownRightIcon;
  return (
    <span
      className={cn(
        "num inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[0.7rem] font-semibold",
        good === null && "bg-muted text-muted-foreground",
        good === true && "bg-income/12 text-income",
        good === false && "bg-expense/12 text-expense",
        className,
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {formatDeltaPct(flat ? 0 : change, locale)}
    </span>
  );
}
