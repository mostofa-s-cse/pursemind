"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatAxis, formatMoney } from "@/lib/money";
import { AXIS_STYLE, ChartTable, ChartTooltip, chartMotion, usePrefersReducedMotion } from "./chart-parts";

export type TrendDatum = { label: string; value: number };

/** Single-series area chart: monthly spending trend, account balance history. */
export function TrendArea({
  data,
  locale,
  name,
  color = "var(--chart-1)",
  tableCaption,
  periodLabel,
  height = 224,
}: {
  data: TrendDatum[];
  locale: string;
  name: string;
  color?: string;
  tableCaption: string;
  periodLabel: string;
  height?: number;
}) {
  const motion = chartMotion(usePrefersReducedMotion());
  const gradientId = useId();
  return (
    <div>
      <div className="w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} accessibilityLayer>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.4} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 6" />
            <XAxis dataKey="label" tick={AXIS_STYLE} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis
              tick={AXIS_STYLE}
              tickLine={false}
              axisLine={false}
              width={locale === "bn" ? 58 : 40}
              tickFormatter={(v: number) => formatAxis(v, locale)}
            />
            <Tooltip
              content={({ active, label, payload }) => (
                <ChartTooltip
                  active={active}
                  label={String(label ?? "")}
                  locale={locale}
                  rows={(payload ?? []).map((p) => ({ name, value: Number(p.value), color }))}
                />
              )}
            />
            <Area
              type="monotone"
              dataKey="value"
              name={name}
              stroke={color}
              strokeWidth={2.5}
              fill={`url(#${gradientId})`}
              dot={data.length <= 12 ? { r: 3, fill: color, strokeWidth: 0 } : false}
              activeDot={{ r: 5 }}
              {...motion}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption={tableCaption}
        columns={[periodLabel, name]}
        rows={data.map((d) => [d.label, formatMoney(d.value, locale)])}
      />
    </div>
  );
}
