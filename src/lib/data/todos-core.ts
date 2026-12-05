/** Pure todo helpers (no server-only import: shared by the page, the calendar, the notification sync and tests). */

export type Todo = { id: string; title: string; dueDate: string | null; done: boolean; doneAt: string | null; createdAt: string };

export type TodoGroups = { overdue: Todo[]; today: Todo[]; upcoming: Todo[]; noDate: Todo[]; done: Todo[] };

/** `today` is the Dhaka calendar date (YYYY-MM-DD), so dates compare as plain strings. */
export function groupTodos(todos: Todo[], today: string): TodoGroups {
  const g: TodoGroups = { overdue: [], today: [], upcoming: [], noDate: [], done: [] };
  for (const t of todos) {
    if (t.done) g.done.push(t);
    else if (!t.dueDate) g.noDate.push(t);
    else if (t.dueDate < today) g.overdue.push(t);
    else if (t.dueDate === today) g.today.push(t);
    else g.upcoming.push(t);
  }
  const byDue = (a: Todo, b: Todo) => (a.dueDate ?? "").localeCompare(b.dueDate ?? "") || a.createdAt.localeCompare(b.createdAt);
  g.overdue.sort(byDue);
  g.upcoming.sort(byDue);
  g.today.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  g.noDate.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  g.done.sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""));
  return g;
}

type Row = { id: string; title: string; due_date: string | null; done: boolean; done_at: string | null; created_at: string };

export const toTodo = (r: Row): Todo => ({ id: r.id, title: r.title, dueDate: r.due_date, done: r.done, doneAt: r.done_at, createdAt: r.created_at });

/** Whole days from `today` to `due` (both YYYY-MM-DD): negative when overdue. */
export function daysUntil(due: string, today: string): number {
  const ms = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  return Math.round((ms(due) - ms(today)) / 86_400_000);
}

export type Counts = { open: number; done: number; overdue: number; today: number };

export function countTodos(g: TodoGroups): Counts {
  return { open: g.overdue.length + g.today.length + g.upcoming.length + g.noDate.length, done: g.done.length, overdue: g.overdue.length, today: g.today.length };
}
