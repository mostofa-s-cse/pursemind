"use client";

import { useId } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatAxis, formatMoney } from "@/lib/money";
import { AXIS_STYLE, ChartTable, ChartTooltip, chartMotion, usePrefersReducedMotion } from "./chart-parts";

export type CashflowDatum = { label: string; income: number; expense: number };

export function CashflowBars({
  data,
  locale,
  labels,
  tableCaption,
  fill = false,
}: {
  data: CashflowDatum[];
  locale: string;
  labels: { income: string; expense: string; period: string };
  tableCaption: string;
  /** Grow to fill the card (the parent must be a flex column). Otherwise the chart has a fixed height. */
  fill?: boolean;
}) {
  const motion = chartMotion(usePrefersReducedMotion());
  const uid = useId();
  const gIncome = `${uid}-income`;
  const gExpense = `${uid}-expense`;
  return (
    <div className={fill ? "flex flex-1 flex-col" : undefined}>
      <div className={fill ? "min-h-56 w-full flex-1 sm:min-h-64" : "h-56 w-full sm:h-64"}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2} accessibilityLayer>
            <defs>
              <linearGradient id={gIncome} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--income)" stopOpacity={1} />
                <stop offset="100%" stopColor="var(--income)" stopOpacity={0.45} />
              </linearGradient>
              <linearGradient id={gExpense} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--expense)" stopOpacity={1} />
                <stop offset="100%" stopColor="var(--expense)" stopOpacity={0.45} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 6" />
            <XAxis dataKey="label" tick={AXIS_STYLE} tickLine={false} axisLine={false} minTickGap={16} />
            <YAxis
              tick={AXIS_STYLE}
              tickLine={false}
              axisLine={false}
              width={locale === "bn" ? 58 : 40}
              tickFormatter={(v: number) => formatAxis(v, locale)}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.45, radius: 8 }}
              content={({ active, label, payload }) => (
                <ChartTooltip
                  active={active}
                  label={String(label ?? "")}
                  locale={locale}
                  rows={(payload ?? []).map((p) => ({
                    name: String(p.name),
                    value: Number(p.value),
                    color: String(p.color),
                  }))}
                />
              )}
            />
            <Bar dataKey="income" name={labels.income} fill={`url(#${gIncome})`} radius={[6, 6, 2, 2]} maxBarSize={24} {...motion} />
            <Bar dataKey="expense" name={labels.expense} fill={`url(#${gExpense})`} radius={[6, 6, 2, 2]} maxBarSize={24} {...motion} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 flex items-center justify-center gap-5 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-income" aria-hidden="true" />
          {labels.income}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-expense" aria-hidden="true" />
          {labels.expense}
        </li>
      </ul>
      <ChartTable
        caption={tableCaption}
        columns={[labels.period, labels.income, labels.expense]}
        rows={data.map((d) => [d.label, formatMoney(d.income, locale), formatMoney(d.expense, locale)])}
      />
    </div>
  );
}
