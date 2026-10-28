"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney } from "@/lib/money";
import { AXIS_STYLE, ChartTable, ChartTooltip } from "./chart-parts";

export type CashflowDatum = { label: string; income: number; expense: number };

export function CashflowBars({
  data,
  locale,
  labels,
  tableCaption,
}: {
  data: CashflowDatum[];
  locale: string;
  labels: { income: string; expense: string; period: string };
  tableCaption: string;
}) {
  return (
    <div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="label" tick={AXIS_STYLE} tickLine={false} axisLine={false} minTickGap={16} />
            <YAxis
              tick={AXIS_STYLE}
              tickLine={false}
              axisLine={false}
              width={48}
              tickFormatter={(v: number) => formatMoney(v, locale, { compact: true })}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.5 }}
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
            <Bar dataKey="income" name={labels.income} fill="var(--income)" radius={[5, 5, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            <Bar dataKey="expense" name={labels.expense} fill="var(--expense)" radius={[5, 5, 0, 0]} maxBarSize={22} isAnimationActive={false} />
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
