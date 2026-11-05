import { getT } from "@/i18n/server";
import { AppShell } from "@/components/layout/app-shell";
import { TransactionFormProvider } from "@/features/transactions/transaction-form";
import { listAccounts } from "@/lib/data/accounts";
import { listCategories } from "@/lib/data/categories";
import { getProfile, requireUser } from "@/lib/data/session";
import { enqueueJob } from "@/lib/jobs/enqueue";
import { isSupport } from "@/lib/admin/roles";
import { TERMS_VERSION } from "@/lib/legal";
import { TermsGate } from "@/features/legal/terms-gate";
import { getAvatarUrl } from "@/lib/data/avatar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireUser();
  const { lng } = await getT();

  // Recurring transactions are posted by the worker (and right after a rule is saved) and alerts by the worker. The page only asks for
  // a notification refresh, at most once per 15 minutes per user, and does not wait for it.
  void enqueueJob("notifications.sync", {}, { minIntervalSeconds: 15 * 60 }).catch(() => undefined);

  const [profile, accounts, categories, unread, avatarUrl] = await Promise.all([
    getProfile(),
    listAccounts(),
    listCategories(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("is_read", false),
    getAvatarUrl(),
  ]);

  return (
    <TransactionFormProvider accounts={accounts} categories={categories} locale={lng} userId={user.id}>
      <AppShell name={profile?.full_name ?? user.email ?? ""} email={user.email ?? ""} unread={unread.count ?? 0} avatarUrl={avatarUrl} showAdmin={isSupport(profile)}>
        {children}
        {profile && profile.terms_version !== TERMS_VERSION && <TermsGate />}
      </AppShell>
    </TransactionFormProvider>
  );
}
