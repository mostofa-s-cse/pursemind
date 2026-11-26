import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/dates";
import { audit } from "@/lib/security/audit";
import { APP_SLUG } from "@/lib/brand";
import { toBackupRow } from "@/lib/data/backup-export";

export const runtime = "nodejs";

const TABLES = [
  "accounts", "categories", "transfers", "recurring_transactions", "transactions", "transaction_splits",
  "budgets", "savings_goals", "goal_contributions", "debts", "debt_payments", "note_folders", "notes", "todos",
] as const;

/** Full export of the signed-in user's data. RLS guarantees only their own rows come back. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const out: Record<string, unknown> = { app: APP_SLUG, version: 1, exportedAt: new Date().toISOString() };
  for (const table of TABLES) {
    const { data, error } = await supabase.from(table).select("*").limit(100000);
    if (error) return NextResponse.json({ error: "export_failed" }, { status: 500 });
    // Amounts are encrypted in the database; the file keeps plain amounts, so decrypt here.
    // Notes in Recently deleted are not part of the file.
    const kept = table === "notes" ? (data ?? []).filter((row) => (row as { deleted_at: string | null }).deleted_at === null) : (data ?? []);
    try {
      out[table] = kept.map((row) => toBackupRow(table, row as never));
    } catch {
      // A value that cannot be decrypted (wrong key, damaged row): say so, instead of an unhandled error.
      return NextResponse.json({ error: "export_failed" }, { status: 500 });
    }
  }

  await audit("backup_download");
  return new NextResponse(JSON.stringify(out), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${APP_SLUG}-backup-${today()}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
