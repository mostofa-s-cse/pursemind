import type { Metadata } from "next";
import { ListChecksIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { TodoAdd } from "@/features/todos/todo-add";
import { TodoRow } from "@/features/todos/todo-row";
import { getT } from "@/i18n/server";
import { today } from "@/lib/dates";
import { listTodos } from "@/lib/data/todos";
import { groupTodos, type Todo } from "@/lib/data/todos-core";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.todos") };
}

const ORDER = ["overdue", "today", "upcoming", "noDate", "done"] as const;

export default async function TodosPage() {
  const { t, lng } = await getT("todos");
  const todos = await listTodos();
  const groups = groupTodos(todos, today());

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      <TodoAdd />
      {todos.length === 0 ? (
        <EmptyState icon={<ListChecksIcon />} title={t("empty")} description={t("emptyHint")} />
      ) : (
        <div className="space-y-6">
          {ORDER.map((key) => {
            const list: Todo[] = groups[key];
            if (list.length === 0) return null;
            return (
              <section key={key} aria-labelledby={`todos-${key}`}>
                <h2 id={`todos-${key}`} className="mb-2 flex items-center gap-2 px-3 text-sm font-medium text-muted-foreground">
                  {key === "overdue" && <span aria-hidden="true" className="size-1.5 rounded-full bg-destructive" />}
                  {t(`groups.${key}`)}
                  <span className="font-mono text-xs font-normal tabular-nums">{list.length}</span>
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
