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
