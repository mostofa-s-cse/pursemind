import { cn } from "@/lib/utils";
import type { BudgetStatus } from "@/lib/data/budgets";

const BAR: Record<BudgetStatus, string> = {
  ok: "bg-primary",
  warning: "bg-warning",
  exceeded: "bg-expense",
};

/** Progress bar with an exposed progressbar role; status is also conveyed by text, never color alone. */
export function BudgetBar({
  percent,
  status,
  label,
  className,
}: {
  percent: number;
  status: BudgetStatus;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(Math.round(percent), 100)}
      className={cn("h-2 overflow-hidden rounded-full bg-muted", className)}
    >
      <div className={cn("bar-grow h-full rounded-full transition-[width] duration-500", BAR[status])} style={{ width: `${Math.min(percent, 100)}%` }} />
    </div>
  );
}
