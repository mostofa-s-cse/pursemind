import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/dates";
import { audit } from "@/lib/security/audit";
import { APP_SLUG } from "@/lib/brand";

export const runtime = "nodejs";

const TABLES = [
  "accounts", "categories", "transfers", "recurring_transactions", "transactions",
  "budgets", "savings_goals", "goal_contributions", "debts", "debt_payments",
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
    out[table] = (data ?? []).map((row) => {
      // user_id is re-assigned on restore; computed columns are rebuilt by the database.
      const { user_id: _u, signed_amount: _s, is_settled: _i, ...rest } = row as Record<string, unknown>;
      return rest;
    });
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
