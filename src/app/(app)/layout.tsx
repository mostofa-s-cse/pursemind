import { getT } from "@/i18n/server";
import { AppShell } from "@/components/layout/app-shell";
import { TransactionFormProvider } from "@/features/transactions/transaction-form";
import { listAccounts } from "@/lib/data/accounts";
import { listCategories } from "@/lib/data/categories";
import { getProfile, requireUser } from "@/lib/data/session";
import { syncNotifications } from "@/lib/data/notifications";
import { today } from "@/lib/dates";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const { lng } = await getT();

  // Materialise any recurring transactions that came due, then load shell data.
  await supabase.rpc("process_recurring", { p_today: today() });
  await syncNotifications();

  const [profile, accounts, categories, unread] = await Promise.all([
    getProfile(),
    listAccounts(),
    listCategories(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("is_read", false),
  ]);

  return (
    <TransactionFormProvider accounts={accounts} categories={categories} locale={lng} userId={user.id}>
      <AppShell name={profile?.full_name ?? user.email ?? ""} email={user.email ?? ""} unread={unread.count ?? 0}>
        {children}
      </AppShell>
    </TransactionFormProvider>
  );
}
