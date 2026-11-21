import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { Panel } from "@/features/dashboard/stat-card";
import { DeleteAccount } from "@/features/settings/delete-account";
import { CategoryManager, DataBackup, PasswordForm, ProfileForm, SignOutEverywhere } from "@/features/settings/settings-forms";
import { listCategories } from "@/lib/data/categories";
import { getProfile, requireUser } from "@/lib/data/session";
import { formatDate } from "@/lib/dates";
import { MfaSettings } from "@/features/auth/mfa-forms";
import { isSupport } from "@/lib/admin/roles";
import { AvatarUpload } from "@/features/settings/avatar-upload";
import { getAvatarUrl } from "@/lib/data/avatar";
import { cookies } from "next/headers";
import { AppearanceSettings } from "@/features/settings/appearance";
import { parseSkin, SKIN_COOKIE } from "@/lib/skin";
import { SettingsTabs } from "@/features/settings/settings-tabs";
import { parseSettingsTab } from "@/features/settings/tabs";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT("common");
  return { title: t("nav.settings") };
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ mfa?: string; tab?: string }> }) {
  const { t, lng } = await getT("settings");
  const { user, supabase } = await requireUser();
  const [profile, categories, { data: trail }, { data: factors }] = await Promise.all([
    getProfile(),
    listCategories(),
    supabase.from("audit_log").select("id, event, ip, created_at").order("created_at", { ascending: false }).limit(8),
    supabase.auth.mfa.listFactors(),
  ]);
  const factorId = factors?.totp.find((f) => f.status === "verified")?.id ?? null;
  const staff = isSupport(profile);
  const skin = parseSkin((await cookies()).get(SKIN_COOKIE)?.value);
  const query = await searchParams;
  const mfaRequired = staff || query.mfa === "required";
  const initial = query.mfa === "required" ? "security" : parseSettingsTab(query.tab);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />
      <SettingsTabs
        initial={initial}
        labels={{ profile: t("profile.title"), appearance: t("appearance.title"), security: t("security.title"), categories: t("categories.title"), backup: t("backup.title"), danger: t("danger.title") }}
        panels={{
          profile: (
      <div className="grid gap-4 @4xl/main:grid-cols-2">
        <Panel title={t("profile.title")}>
          <AvatarUpload name={profile?.full_name ?? user.email ?? ""} userId={user.id} url={await getAvatarUrl()} />
          <p className="my-4 text-sm text-muted-foreground">{user.email}</p>
          <ProfileForm name={profile?.full_name ?? ""} locale={profile?.locale ?? lng} />
        </Panel>
        <Panel title={t("password.title")}>
          <PasswordForm />
        </Panel>
      </div>
          ),
          appearance: (
      <Panel title={t("appearance.title")}>
        <AppearanceSettings initialSkin={skin} />
      </Panel>
          ),
          security: (
      <Panel title={t("security.title")}>
        <div className="space-y-5">
          <MfaSettings factorId={factorId} required={mfaRequired} isStaff={staff} />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{t("security.signOutAllHint")}</p>
            <SignOutEverywhere />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">{t("security.recent")}</h3>
            {trail?.length ? (
              <ul className="divide-y rounded-xl border text-sm">
                {trail.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <span>{t(`security.events.${a.event}`)}</span>
                    <span className="num text-xs text-muted-foreground">
                      {formatDate(a.created_at, lng)}
                      {a.ip && a.ip !== "unknown" ? ` · ${a.ip}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t("security.noEvents")}</p>
            )}
          </div>
        </div>
      </Panel>
          ),
          categories: (
      <Panel title={t("categories.title")}>
        <CategoryManager categories={categories} locale={lng} />
      </Panel>
          ),
          backup: (
      <Panel title={t("backup.title")}>
        <DataBackup />
      </Panel>
          ),
          danger: (
      <Panel title={t("danger.title")} className="border-destructive/30">
        <DeleteAccount />
      </Panel>
          ),
        }}
      />
    </div>
  );
}
