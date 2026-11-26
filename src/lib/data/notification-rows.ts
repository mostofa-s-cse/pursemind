import { shiftDay } from "@/lib/dates";

/** A bill reminder. The amount is deliberately not in it: notification bodies are stored as plain text. */
export function billDueRow(userId: string, rule: { id: string; description: string; next_run_date: string }) {
  return {
    user_id: userId,
    type: "bill_due",
    title: "notifications.billDue",
    body: JSON.stringify({ name: rule.description, date: rule.next_run_date }),
    link: "/recurring",
    dedupe_key: `bill:${rule.id}:${rule.next_run_date}`,
  };
}

/** A reminder that a todo is due (or overdue). One per todo and due date: moving the date makes a fresh one. */
export function todoDueRow(userId: string, todo: { id: string; title: string; due_date: string }) {
  return {
    user_id: userId,
    type: "todo_due",
    title: "notifications.todoDue",
    body: JSON.stringify({ name: todo.title, date: todo.due_date }),
    link: "/todos",
    dedupe_key: `todo:${todo.id}:${todo.due_date}`,
  };
}

/** Open todos get a reminder from the day they are due until a week later; older ones stay on /todos only. */
export function todoDueWindow(today: string): { from: string; to: string } {
  return { from: shiftDay(today, -7), to: today };
}
