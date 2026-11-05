import { PaceChart } from "@/components/charts/pace-chart";
import { getT } from "@/i18n/server";
import type { PacePoint } from "@/lib/data/dashboard-insights";
import { Panel } from "./stat-card";
import { DeltaBadge } from "./delta-badge";

/** "Am I spending faster than last time?": the running total against the period before, with the verdict as a badge. */
export async function PaceCard({ series, change }: { series: PacePoint[]; change: number | null }) {
  const { t, lng } = await getT("finance");
  return (
    <Panel title={t("dashboard.pace.title")}>
      <div className="-mt-3 mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        {change !== null ? (
          <>
            <DeltaBadge change={change} goodWhen="down" locale={lng} />
            <span>{t("dashboard.pace.vs")}</span>
          </>
        ) : (
          <span>{t("dashboard.pace.none")}</span>
        )}
      </div>
      <PaceChart
        data={series.map((p) => ({ day: p.day, current: p.current, previous: p.previous }))}
        locale={lng}
        labels={{ current: t("dashboard.pace.current"), previous: t("dashboard.pace.previous"), day: t("dashboard.pace.day", { n: "#" }) }}
        tableCaption={t("dashboard.pace.title")}
      />
    </Panel>
  );
}
