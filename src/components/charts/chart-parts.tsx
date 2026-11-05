"use client";

import { useSyncExternalStore } from "react";
import { formatMoney } from "@/lib/money";

export type TooltipRow = { name: string; value: number; color: string };

/** Shared tooltip card (also reachable by keyboard through Recharts' accessibilityLayer). */
export function ChartTooltip({
  active,
  label,
  rows,
  locale,
}: {
  active?: boolean;
  label?: string;
  rows: TooltipRow[];
  locale: string;
}) {
  if (!active || !rows.length) return null;
  return (
    <div className="min-w-36 rounded-xl border bg-popover px-3 py-2 text-xs shadow-lg">
      {label && <p className="mb-1.5 font-medium text-popover-foreground">{label}</p>}
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full" style={{ backgroundColor: r.color }} aria-hidden="true" />
              {r.name}
            </span>
            <span className="num font-medium text-popover-foreground">{formatMoney(r.value, locale)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Screen-reader table alternative for a chart (charts alone are not accessible). */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  // A table ignores the 1px box of `sr-only` and its rows spill out, making the whole page taller (a blank band under the footer). A div clips it.
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const AXIS_STYLE = { fontSize: 11, fill: "var(--muted-foreground)" } as const;

const REDUCED = "(prefers-reduced-motion: reduce)";
/** True when the person asked their device for less motion; charts then draw at once instead of animating in. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(REDUCED);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

/** Shared settings for a chart's entrance animation. */
export const chartMotion = (reduced: boolean) => ({ isAnimationActive: !reduced, animationDuration: 800, animationEasing: "ease-out" as const });
