import Link from "next/link";
import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";

const HREF = { transaction: "/transactions", budget: "/budgets", goal: "/goals", recurring: "/recurring" } as const;

/** A short checklist for people who have not used everything yet; it disappears once every step is done. */
export async function SetupCard({ steps, done, total }: { steps: { key: keyof typeof HREF; done: boolean }[]; done: number; total: number }) {
  const { t, lng } = await getT("finance");
  if (done >= total) return null;
  return (
    <section className="panel-surface fade-up rounded-2xl border p-4 sm:p-5" aria-labelledby="setup-title">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="setup-title" className="text-base font-semibold">{t("dashboard.setup.title")}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("dashboard.setup.progress", { done: formatNumber(done, lng, 0), total: formatNumber(total, lng, 0) })}</p>
        </div>
        <div className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-muted sm:w-32" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-labelledby="setup-title">
          <div className="bar-grow h-full rounded-full bg-primary" style={{ width: `${(done / total) * 100}%` }} />
        </div>
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {steps.map((s) => (
          <li key={s.key}>
            <Link
              href={HREF[s.key]}
              aria-disabled={s.done}
              className={cn("press flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors", s.done ? "pointer-events-none bg-muted/40 text-muted-foreground" : "hover:bg-muted/60")}
            >
              <span className={cn("icon-anim grid size-6 shrink-0 place-items-center rounded-full border", s.done ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                {s.done && <CheckIcon className="size-3.5" aria-hidden="true" />}
              </span>
              <span className={cn("min-w-0 flex-1", s.done && "line-through")}>{t(`dashboard.setup.${s.key}`)}</span>
              {!s.done && <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden="true" />}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
