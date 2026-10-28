import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/features/dashboard/stat-card";
import { CategoryManager, DataBackup, PasswordForm, ProfileForm } from "@/features/settings/settings-forms";
import { listCategories } from "@/lib/data/categories";
import { getProfile, requireUser } from "@/lib/data/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.settings") };
}

export default async function SettingsPage() {
  const { t, lng } = await getT("settings");
  const { user } = await requireUser();
  const [profile, categories] = await Promise.all([getProfile(), listCategories()]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={t("profile.title")}>
          <p className="mb-4 text-sm text-muted-foreground">{user.email}</p>
          <ProfileForm name={profile?.full_name ?? ""} locale={profile?.locale ?? lng} />
        </Panel>
        <Panel title={t("password.title")}>
          <PasswordForm />
        </Panel>
      </div>
      <Panel title={t("categories.title")}>
        <CategoryManager categories={categories} locale={lng} />
      </Panel>
      <Panel title={t("backup.title")}>
        <DataBackup />
      </Panel>
    </div>
  );
}
