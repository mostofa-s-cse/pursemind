import { getT } from "@/i18n/server";
import { formatNumber, formatPercent } from "@/lib/money";
import type { HealthFactor } from "@/lib/data/dashboard";
import { Panel } from "./stat-card";

export async function HealthCard({ score, factors }: { score: number; factors: HealthFactor[] }) {
  const { t, lng } = await getT("finance");
  const band = score >= 75 ? "excellent" : score >= 55 ? "good" : score >= 35 ? "fair" : "needsWork";
  const color = score >= 75 ? "var(--income)" : score >= 55 ? "var(--chart-1)" : score >= 35 ? "var(--warning)" : "var(--expense)";

  const R = 42;
  const C = 2 * Math.PI * R;

  const detail = (f: HealthFactor) => {
    if (f.detail === null) return t("dashboard.health.noData");
    if (f.key === "cushion") return t("dashboard.health.cushionValue", { months: formatNumber(f.detail, lng) });
    return formatPercent(f.key === "savings" ? f.detail * 100 : f.detail, lng);
  };

  return (
    <Panel title={t("dashboard.health.title")} className="h-full">
      <div className="flex items-center gap-5">
        <div className="relative size-28 shrink-0" role="img" aria-label={`${t("dashboard.health.title")}: ${score}/100, ${t(`dashboard.health.${band}`)}`}>
          <svg viewBox="0 0 100 100" className="size-full -rotate-90">
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--muted)" strokeWidth="9" />
            <circle
              cx="50"
              cy="50"
              r={R}
              fill="none"
              stroke={color}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${(score / 100) * C} ${C}`}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="num text-2xl font-semibold leading-none">{formatNumber(score, lng, 0)}</p>
              <p className="mt-0.5 text-[0.65rem] text-muted-foreground">/ {formatNumber(100, lng, 0)}</p>
            </div>
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-lg font-semibold" style={{ color }}>
            {t(`dashboard.health.${band}`)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("dashboard.health.explain")}</p>
        </div>
      </div>

      <ul className="mt-5 space-y-3">
        {factors.map((f) => (
          <li key={f.key}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium">{t(`dashboard.health.factor.${f.key}`)}</span>
              <span className="num text-muted-foreground">{detail(f)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="presentation">
              <div className="h-full rounded-full" style={{ width: `${(f.score / f.max) * 100}%`, backgroundColor: color }} />
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
