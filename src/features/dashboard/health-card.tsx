import { LightbulbIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { formatNumber, formatPercent } from "@/lib/money";
import type { HealthFactor } from "@/lib/data/dashboard";
import { Panel } from "./stat-card";

export async function HealthCard({ score, factors }: { score: number; factors: HealthFactor[] }) {
  const { t, lng } = await getT("finance");
  const band = score >= 75 ? "excellent" : score >= 55 ? "good" : score >= 35 ? "fair" : "needsWork";
  const color = score >= 75 ? "var(--income)" : score >= 55 ? "var(--chart-1)" : score >= 35 ? "var(--warning)" : "var(--expense)";

  // The weakest factor decides the tip; when every factor is strong there is nothing to fix.
  const weakest = [...factors].sort((a, b) => a.score / a.max - b.score / b.max)[0];
  const tip = !weakest || weakest.score / weakest.max >= 0.9 ? "great" : weakest.key;

  const R = 42;
  const C = 2 * Math.PI * R;

  const detail = (f: HealthFactor) => {
    if (f.detail === null) return t("dashboard.health.noData");
    if (f.key === "cushion") return t("dashboard.health.cushionValue", { months: formatNumber(f.detail, lng) });
    return formatPercent(f.key === "savings" ? f.detail * 100 : f.detail, lng);
  };

  return (
    <Panel title={t("dashboard.health.title")} className="flex h-full flex-col">
      <div className="flex items-center gap-5">
        <div className="relative size-32 shrink-0" role="img" aria-label={`${t("dashboard.health.title")}: ${score}/100, ${t(`dashboard.health.${band}`)}`}>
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
              pathLength={100}
              strokeDasharray={`${score} 100`}
              className="ring-draw"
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

      <ul className="mt-6 space-y-3.5">
        {factors.map((f) => (
          <li key={f.key}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium">{t(`dashboard.health.factor.${f.key}`)}</span>
              <span className="num text-muted-foreground">{detail(f)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="presentation">
              <div className="bar-grow h-full rounded-full" style={{ width: `${(f.score / f.max) * 100}%`, backgroundColor: color }} />
            </div>
          </li>
        ))}
      </ul>

      <div className="min-h-5 flex-1" aria-hidden="true" />
      <p className="flex items-start gap-2.5 rounded-xl bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
        <LightbulbIcon className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
        <span>{t(`dashboard.health.tip.${tip}`)}</span>
      </p>
    </Panel>
  );
}
