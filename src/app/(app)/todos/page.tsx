import type { Metadata } from "next";
import Link from "next/link";
import { ListChecksIcon, PartyPopperIcon, Trash2Icon } from "lucide-react";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { clearDoneTodos } from "@/features/todos/actions";
import { TodoAdd } from "@/features/todos/todo-add";
import { TodoRow } from "@/features/todos/todo-row";
import { getT } from "@/i18n/server";
import { today } from "@/lib/dates";
import { listTodos } from "@/lib/data/todos";
import { countTodos, groupTodos, type Todo } from "@/lib/data/todos-core";
import { formatNumber } from "@/lib/money";
import { parseSearch, todosSearchSchema } from "@/lib/schemas/search";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.todos") };
}

const OPEN_ORDER = ["overdue", "today", "upcoming", "noDate"] as const;
type Show = "open" | "done" | "all";

export default async function TodosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { show } = parseSearch(todosSearchSchema, await searchParams);
  const { t, lng } = await getT("todos");
  const todos = await listTodos();
  const groups = groupTodos(todos, today());
  const counts = countTodos(groups);
  const total = counts.open + counts.done;
  const pct = total ? Math.round((counts.done / total) * 100) : 0;
  const n = (v: number) => formatNumber(v, lng, 0);

  const order: (keyof typeof groups)[] = show === "done" ? ["done"] : show === "all" ? [...OPEN_ORDER, "done"] : [...OPEN_ORDER];
  const visible = order.filter((k) => groups[k].length > 0);
  const filters: { key: Show; label: string; count: number }[] = [
    { key: "open", label: t("filter.open"), count: counts.open },
    { key: "done", label: t("filter.done"), count: counts.done },
    { key: "all", label: t("filter.all"), count: total },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title={t("title")} description={t("subtitle")} />

      {total > 0 && (
        <div className="flex items-center gap-4 rounded-2xl border bg-card p-4">
          <div
            role="img"
            aria-label={`${pct}%`}
            className="grid size-14 shrink-0 place-items-center rounded-full"
            style={{ background: `conic-gradient(var(--primary) ${pct}%, var(--muted) 0)` }}
          >
            <span className="num grid size-11 place-items-center rounded-full bg-card text-sm font-bold">{n(pct)}%</span>
          </div>
          <div className="min-w-0">
            <p className="font-semibold">
              {counts.open > 0 ? t("progress.open", { count: counts.open, formatted: n(counts.open) }) : t("progress.allClear")}
              {counts.overdue > 0 && <span className="text-destructive"> · {t("progress.overdue", { formatted: n(counts.overdue) })}</span>}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("progress.doneOf", { done: n(counts.done), total: n(total) })}
              {counts.today > 0 && ` · ${t("progress.dueToday", { formatted: n(counts.today) })}`}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-2xl border bg-card p-3 sm:p-4">
        <TodoAdd />
      </div>

      {total > 0 && (
        <nav aria-label={t("filter.label")} className="flex flex-wrap items-center gap-1.5">
          {filters.map((f) => (
            <Link
              key={f.key}
              href={f.key === "open" ? "/todos" : `/todos?show=${f.key}`}
              scroll={false}
              aria-current={show === f.key ? "page" : undefined}
              className={cn("rounded-full border px-3 py-1.5 text-sm transition-colors", show === f.key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted/60")}
            >
              {f.label} <span className="num opacity-70">{n(f.count)}</span>
            </Link>
          ))}
          {counts.done > 0 && show !== "open" && (
            <span className="ms-auto">
              <ConfirmButton
                label={t("clearDone.button")}
                title={t("clearDone.title")}
                description={t("clearDone.description")}
                confirmLabel={t("clearDone.confirm")}
                action={clearDoneTodos}
                variant="ghost"
                size="sm"
              >
                <Trash2Icon aria-hidden="true" />
                {t("clearDone.button")}
              </ConfirmButton>
            </span>
          )}
        </nav>
      )}

      {total === 0 ? (
        <EmptyState icon={<ListChecksIcon />} title={t("empty")} description={t("emptyHint")} />
      ) : visible.length === 0 ? (
        show === "done" ? (
          <EmptyState icon={<ListChecksIcon />} title={t("emptyDone")} description={t("emptyDoneHint")} />
        ) : (
          <EmptyState icon={<PartyPopperIcon />} title={t("emptyOpen")} description={t("emptyOpenHint")} />
        )
      ) : (
        <div className="space-y-5">
          {visible.map((key) => {
            const list: Todo[] = groups[key];
            return (
              <section key={key} aria-labelledby={`todos-${key}`}>
                <h2
                  id={`todos-${key}`}
                  className={cn("mb-1.5 flex items-center gap-2 px-1 text-sm font-medium", key === "overdue" ? "text-destructive" : "text-muted-foreground")}
                >
                  {t(`groups.${key}`)}
                  <span className={cn("num rounded-full px-2 py-0.5 text-[0.7rem] font-medium", key === "overdue" ? "bg-destructive/10" : "bg-muted")}>{n(list.length)}</span>
                </h2>
                <ul className="divide-y divide-border/60 rounded-2xl border bg-card p-1">
                  {list.map((todo) => (
                    <TodoRow key={todo.id} todo={todo} lng={lng} showDate={key !== "today"} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
