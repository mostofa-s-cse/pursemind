import "server-only";
import { requireUser } from "./session";
import { plainRecurring } from "./row-mappers";
import type { RecurringTransaction } from "@/types/domain";

/** Recurring rules with decrypted amounts. `window` keeps only rules whose next run falls in it. */
export async function listRecurring(opts: { activeOnly?: boolean; window?: { from: string; to: string } } = {}): Promise<RecurringTransaction[]> {
  const { supabase } = await requireUser();
  let q = supabase.from("recurring_transactions").select("*");
  if (opts.activeOnly) q = q.eq("is_active", true);
  if (opts.window) q = q.gte("next_run_date", opts.window.from).lte("next_run_date", opts.window.to);
  const { data, error } = await q.order("is_active", { ascending: false }).order("next_run_date");
  if (error) throw error;
  return (data ?? []).map((r) => plainRecurring(r));
}
