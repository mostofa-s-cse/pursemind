import "server-only";
import { requireUser } from "./session";
import { plainTransfer } from "./row-mappers";
import type { Transfer } from "@/types/domain";

export async function listTransfers(limit = 100): Promise<Transfer[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("transfers")
    .select("*")
    .order("transfer_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r) => plainTransfer(r));
}
