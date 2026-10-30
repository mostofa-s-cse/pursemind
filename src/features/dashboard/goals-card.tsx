import Link from "next/link";
import { TargetIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { EmptyState } from "@/components/shared/empty-state";
import { IconChip } from "@/components/icon";
import { Amount } from "@/components/shared/amount";
import { Button } from "@/components/ui/button";
import type { GoalProgress } from "@/lib/data/goals";
import { formatPercent } from "@/lib/money";
import { Panel } from "./stat-card";

export async function GoalsCard({ goals }: { goals: GoalProgress[] }) {
  const { t, lng } = await getT("finance");
  const { t: tc } = await getT("common");
  return (
    <Panel
      title={t("dashboard.savingsProgress")}
      className="h-full"
      action={
        <Link href="/goals" className="text-sm font-medium text-primary hover:underline">
          {tc("actions.viewAll")}
        </Link>
      }
    >
      {goals.length === 0 ? (
        <EmptyState
          className="border-0 p-0 py-6"
          icon={<TargetIcon />}
          title={t("dashboard.noGoals")}
          description={t("goals.emptyHint")}
          action={
            <Button size="lg" nativeButton={false} render={<Link href="/goals" />}>
              {t("goals.add")}
            </Button>
          }
        />
      ) : (
        <ul className="space-y-4">
          {goals.map((g) => (
            <li key={g.id} className="flex items-center gap-3">
              <IconChip name={g.icon} color={g.color} className="size-10" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{g.name}</span>
                  <span className="num text-xs text-muted-foreground">{formatPercent(g.percent, lng)}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={g.name}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(g.percent)}
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <div className="h-full rounded-full" style={{ width: `${g.percent}%`, backgroundColor: g.color }} />
                </div>
                <p className="num text-xs text-muted-foreground">
                  <Amount value={g.current_amount} locale={lng} className="font-normal" /> / <Amount value={g.target_amount} locale={lng} className="font-normal" />
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
