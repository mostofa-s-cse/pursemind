import "server-only";
import { allRows } from "./ledger-core";
import { requireUser } from "./session";
import { toTodo, type Todo } from "./todos-core";

const COLUMNS = "id,title,due_date,done,done_at,created_at";

/** Every todo of the signed-in user (row level security scopes the query). */
export async function listTodos(): Promise<Todo[]> {
  const { supabase } = await requireUser();
  const rows = await allRows((from, to) => supabase.from("todos").select(COLUMNS).order("id").range(from, to));
  return rows.map(toTodo);
}

/** Todos due inside a month range, done or not, for the calendar. */
export async function listTodosForMonth(range: { from: string; to: string }): Promise<Todo[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("todos").select(COLUMNS).gte("due_date", range.from).lte("due_date", range.to).order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []).map(toTodo);
}
