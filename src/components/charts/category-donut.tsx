"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatMoney, formatPercent } from "@/lib/money";
import { PrivateAmount } from "@/components/shared/private-amount";
import { ChartTable, ChartTooltip } from "./chart-parts";

export type DonutSlice = { name: string; value: number; color: string };

export function CategoryDonut({
  data,
  locale,
  centerLabel,
  tableCaption,
  columns,
}: {
  data: DonutSlice[];
  locale: string;
  centerLabel: string;
  tableCaption: string;
  columns: [string, string];
}) {
  const total = data.reduce((a, d) => a + d.value, 0);

  return (
    <div className="@container/donut">
      <div className="grid items-center gap-6 @md/donut:grid-cols-[11rem_minmax(0,1fr)] @lg/donut:grid-cols-[13rem_minmax(0,1fr)]">
        <div className="relative mx-auto aspect-square w-full max-w-52">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart accessibilityLayer>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius="68%"
                outerRadius="100%"
                paddingAngle={data.length > 1 ? 2 : 0}
                stroke="none"
                cornerRadius={6}
                isAnimationActive={false}
              >
                {data.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => (
                  <ChartTooltip
                    active={active}
                    locale={locale}
                    rows={(payload ?? []).map((p) => ({
                      name: String(p.name),
                      value: Number(p.value),
                      color: (p.payload as DonutSlice).color,
                    }))}
                  />
                )}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="text-xs text-muted-foreground">{centerLabel}</p>
              <p className="num pointer-events-auto text-lg font-semibold"><PrivateAmount>{formatMoney(total, locale, { compact: true })}</PrivateAmount></p>
            </div>
          </div>
        </div>

        <ul className="space-y-2.5">
          {data.map((d) => (
            <li key={d.name} className="flex items-center gap-3 text-sm">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: d.color }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{d.name}</span>
              <span className="num text-muted-foreground">{formatPercent((d.value / total) * 100, locale)}</span>
              <span className="num w-24 text-end font-medium">{formatMoney(d.value, locale)}</span>
            </li>
          ))}
        </ul>

        <ChartTable
          caption={tableCaption}
          columns={columns}
          rows={data.map((d) => [d.name, formatMoney(d.value, locale)])}
        />
      </div>
    </div>
  );
}
