"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatMoney, formatPercent } from "@/lib/money";
import { PrivateAmount } from "@/components/shared/private-amount";
import { DeltaBadge } from "@/features/dashboard/delta-badge";
import { ChartTable, ChartTooltip, chartMotion, usePrefersReducedMotion } from "./chart-parts";

export type DonutSlice = { name: string; value: number; color: string; /** Change against the period before (percent), null when there is nothing to compare. */ delta?: number | null };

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
  const motion = chartMotion(usePrefersReducedMotion());
  const total = data.reduce((a, d) => a + d.value, 0);

  return (
    <div className="@container/donut flex flex-1 items-center">
      <div className="grid w-full items-center gap-6 @md/donut:grid-cols-[11rem_minmax(0,1fr)] @lg/donut:grid-cols-[13rem_minmax(0,1fr)]">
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
                {...motion}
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

        <ul className="space-y-3">
          {data.map((d) => {
            const pct = total > 0 ? (d.value / total) * 100 : 0;
            return (
              <li key={d.name} className="text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: d.color }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate font-medium">{d.name}</span>
                  <span className="num text-xs text-muted-foreground">{formatPercent(pct, locale)}</span>
                  {d.delta !== undefined && d.delta !== null && <DeltaBadge change={d.delta} goodWhen="down" locale={locale} className="hidden sm:inline-flex" />}
                  <span className="num min-w-20 text-end font-medium"><PrivateAmount>{formatMoney(d.value, locale)}</PrivateAmount></span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div className="bar-grow h-full rounded-full" style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: d.color }} />
                </div>
              </li>
            );
          })}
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
