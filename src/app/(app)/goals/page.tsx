import type { Metadata } from "next";
import { CheckCircle2Icon, PencilIcon, TargetIcon, Trash2Icon } from "lucide-react";
import { getT } from "@/i18n/server";
import { IconChip } from "@/components/icon";
import { Amount } from "@/components/shared/amount";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { deleteGoal } from "@/features/goals/actions";
import { ContributionButton, GoalFormButton } from "@/features/goals/goal-forms";
import { listGoals } from "@/lib/data/goals";
import { formatDate } from "@/lib/dates";
import { formatNumber, formatPercent } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.goals") };
}

export default async function GoalsPage() {
  const { t, lng } = await getT("finance");
  const goals = await listGoals();

  return (
    <div className="space-y-6">
      <PageHeader title={t("goals.title")} description={t("goals.subtitle")} actions={<GoalFormButton />} />

      {goals.length === 0 ? (
        <EmptyState icon={<TargetIcon />} title={t("goals.empty")} description={t("goals.emptyHint")} action={<GoalFormButton />} />
      ) : (
        <ul className="grid gap-4 @2xl/main:grid-cols-2 @4xl/main:grid-cols-3">
          {goals.map((g) => (
            <li key={g.id} className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <IconChip name={g.icon} color={g.color} className="size-11" />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{g.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {g.is_completed ? (
                        <span className="inline-flex items-center gap-1 text-income">
                          <CheckCircle2Icon className="size-3.5" aria-hidden="true" />
                          {t("goals.completed")}
                        </span>
                      ) : g.target_date ? (
                        t("goals.dueOn", { date: formatDate(g.target_date, lng) })
                      ) : (
                        t("goals.noDeadline")
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <GoalFormButton goal={g} variant="ghost">
                    <PencilIcon aria-label={t("goals.edit")} />
                  </GoalFormButton>
                  <ConfirmButton label={t("goals.delete")} action={deleteGoal.bind(null, g.id)} variant="ghost" size="icon-sm" iconOnly>
                    <Trash2Icon aria-hidden="true" />
                  </ConfirmButton>
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-2xl font-semibold">
                    <Amount value={g.current_amount} locale={lng} className="font-semibold" />
                  </p>
                  <p className="num text-sm text-muted-foreground">{formatPercent(g.percent, lng)}</p>
                </div>
                <div
                  role="progressbar"
                  aria-label={g.name}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(g.percent)}
                  className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"
                >
                  <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${g.percent}%`, backgroundColor: g.color }} />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("goals.of")} <Amount value={g.target_amount} locale={lng} className="font-normal" />
                </p>
              </div>

              {!g.is_completed && g.perMonth !== null && g.perDay !== null && (
                <dl className="grid grid-cols-2 gap-3 rounded-xl bg-muted/60 p-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">{t("goals.perMonth")}</dt>
                    <dd className="mt-0.5 text-sm"><Amount value={g.perMonth} locale={lng} /></dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t("goals.perDay")}</dt>
                    <dd className="mt-0.5 text-sm"><Amount value={g.perDay} locale={lng} /></dd>
                  </div>
                  <div className="col-span-2 text-muted-foreground">
                    {t("goals.daysLeft", { count: g.daysLeft ?? 0, formatted: formatNumber(g.daysLeft ?? 0, lng, 0) })}
                  </div>
                </dl>
              )}

              <div className="mt-auto flex gap-2">
                <ContributionButton goalId={g.id} goalName={g.name} kind="deposit" />
                <ContributionButton goalId={g.id} goalName={g.name} kind="withdraw" max={Number(g.current_amount)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
