import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { amountAad, decryptAmount, encryptAmount } from "@/lib/money-crypto";
import { occurrenceId, planRecurring } from "./plan";

/**
 * Posts every recurring transaction that is due for one user, as that user (row level security scopes everything).
 * Replaces the process_recurring SQL functions: the database cannot read the encrypted amounts. Safe to run twice or
 * from two places at once: each occurrence has a fixed id and an existing row is left alone. Returns how many
 * occurrences were due.
 */
export async function runRecurringForUser(supabase: SupabaseClient<Database>, userId: string, today: string, key?: string): Promise<number> {
  const { data: rules, error } = await supabase.from("recurring_transactions").select("*").eq("is_active", true).lte("next_run_date", today);
  if (error) throw new Error(error.message);

  let due = 0;
  for (const rule of rules ?? []) {
    const plan = planRecurring(rule, today);
    if (plan.dates.length === 0) {
      // Nothing to post, but a rule whose end date has passed must still be switched off.
      if (plan.isActive !== rule.is_active) {
        const off = await supabase.from("recurring_transactions").update({ next_run_date: plan.nextRunDate, is_active: plan.isActive }).eq("id", rule.id);
        if (off.error) throw new Error(off.error.message);
      }
      continue;
    }
    if (typeof rule.amount_enc !== "string") throw new Error(`recurring_transactions.amount_enc is empty for rule ${rule.id}`);
    const paisa = decryptAmount(rule.amount_enc, amountAad("recurring_transactions", "amount_enc", rule.id, userId), key);

    const rows = plan.dates.map((date) => {
      const id = occurrenceId(rule.id, date);
      return {
        id,
        user_id: userId,
        account_id: rule.account_id,
        type: rule.type,
        amount_enc: encryptAmount(paisa, amountAad("transactions", "amount_enc", id, userId), key),
        category_id: rule.category_id,
        description: rule.description,
        transaction_date: date,
        recurring_id: rule.id,
      };
    });
    const posted = await supabase.from("transactions").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (posted.error) throw new Error(posted.error.message);
    const moved = await supabase.from("recurring_transactions").update({ next_run_date: plan.nextRunDate, is_active: plan.isActive }).eq("id", rule.id);
    if (moved.error) throw new Error(moved.error.message);
    due += rows.length;
  }
  return due;
}
