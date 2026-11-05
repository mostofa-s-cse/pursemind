"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatAxis, formatMoney, formatNumber } from "@/lib/money";
import { AXIS_STYLE, ChartTable, ChartTooltip, chartMotion, usePrefersReducedMotion } from "./chart-parts";

export type PaceDatum = { day: number; current: number | null; previous: number };

/**
 * Running total of spending through the period (solid, filled) against the same days of the period before (dashed).
 * Where the solid line sits below the dashed one, spending is slower than last time. The line stops at today.
 */
export function PaceChart({
  data,
  locale,
  labels,
  tableCaption,
}: {
  data: PaceDatum[];
  locale: string;
  /** `day` is a template with a # where the day number goes ("Day #"); functions cannot be passed from a server component. */
  labels: { current: string; previous: string; day: string };
  tableCaption: string;
}) {
  const motion = chartMotion(usePrefersReducedMotion());
  const id = useId();
  return (
    <div>
      <div className="h-56 w-full sm:h-60">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} accessibilityLayer>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--expense)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--expense)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 6" />
            <XAxis dataKey="day" tick={AXIS_STYLE} tickLine={false} axisLine={false} minTickGap={20} tickFormatter={(d: number) => formatNumber(d, locale, 0)} />
            <YAxis tick={AXIS_STYLE} tickLine={false} axisLine={false} width={locale === "bn" ? 58 : 40} tickFormatter={(v: number) => formatAxis(v, locale)} />
            <Tooltip
              content={({ active, label, payload }) => (
                <ChartTooltip
                  active={active}
                  label={labels.day.replace("#", formatNumber(Number(label), locale, 0))}
                  locale={locale}
                  rows={(payload ?? [])
                    .filter((p) => p.value !== null && p.value !== undefined)
                    .map((p) => ({ name: String(p.name), value: Number(p.value), color: String(p.dataKey === "previous" ? "var(--muted-foreground)" : "var(--expense)") }))}
                />
              )}
            />
            <Area type="monotone" dataKey="previous" name={labels.previous} stroke="var(--muted-foreground)" strokeWidth={2} strokeDasharray="5 5" fill="none" dot={false} activeDot={{ r: 4 }} {...motion} />
            <Area type="monotone" dataKey="current" name={labels.current} stroke="var(--expense)" strokeWidth={2.5} fill={`url(#${id})`} dot={false} activeDot={{ r: 5 }} connectNulls={false} {...motion} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 flex items-center justify-center gap-5 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-expense" aria-hidden="true" />
          {labels.current}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-0 w-4 border-t-2 border-dashed border-muted-foreground" aria-hidden="true" />
          {labels.previous}
        </li>
      </ul>
      <ChartTable
        caption={tableCaption}
        columns={[labels.day, labels.current, labels.previous]}
        rows={data.map((d) => [d.day, d.current === null ? "" : formatMoney(d.current, locale), formatMoney(d.previous, locale)])}
      />
    </div>
  );
}
