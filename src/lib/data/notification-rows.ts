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
