import type { Metadata } from "next";
import { SettingsForm, type AiKeyState, type SettingsFormState, type SettingsMeta } from "@/features/admin/settings-form";
import { SETTING_KEYS } from "@/features/admin/settings-schemas";
import { requireAdmin } from "@/lib/admin/guard";
import { env, secretsKeys } from "@/lib/env";
import { defaultsSchema, deletionSchema, announcementSchema, featuresSchema, maintenanceSchema, aiLimitsSchema, rateLimitsSchema } from "@/lib/settings/schema";

export const metadata: Metadata = { title: "Settings" };

type Stored = Record<string, { value: Record<string, unknown>; updated_at: string | null; updated_by: string | null }>;

const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").join("\n") : "");
const num = (v: unknown) => (typeof v === "number" ? String(v) : "");

export default async function AdminSettingsPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("admin_get_settings");
  if (error) throw new Error("Could not load settings");
  const stored = (data ?? {}) as Stored;
  const v = (k: string) => stored[k]?.value ?? {};

  const ai = aiLimitsSchema.safeParse(v("ai_limits"));
  const aiv = ai.success ? ai.data : {};
  const rate = rateLimitsSchema.safeParse(v("rate_limits"));
  const ratev = rate.success ? rate.data : {};
  const mode = v("signup_policy").mode;

  const initial: SettingsFormState = {
    signup_policy: { mode: mode === "closed" || mode === "domains" ? mode : "open", domains: list(v("signup_policy").domains) },
    blocklist: { emails: list(v("blocklist").emails), domains: list(v("blocklist").domains) },
    features: featuresSchema.catch(featuresSchema.parse({})).parse(v("features")),
    ai_limits: { model: aiv.model ?? "", insights_per_hour: num(aiv.insights_per_hour), chat_per_hour: num(aiv.chat_per_hour), receipt_per_hour: num(aiv.receipt_per_hour) },
    rate_limits: { write_per_min: num(ratev.write_per_min), global_per_min: num(ratev.global_per_min), export_per_hour: num(ratev.export_per_hour), restore_per_hour: num(ratev.restore_per_hour) },
    maintenance: maintenanceSchema.catch(maintenanceSchema.parse({})).parse(v("maintenance")),
    announcement: announcementSchema.catch(announcementSchema.parse({})).parse(v("announcement")),
    defaults: (({ language, theme }) => ({ language: language ?? ("auto" as const), theme }))(defaultsSchema.catch(defaultsSchema.parse({})).parse(v("defaults"))),
    deletion: { grace_days: String(deletionSchema.catch(deletionSchema.parse({})).parse(v("deletion")).grace_days) as "15" | "30" },
  };
  const { data: secrets } = await supabase.rpc("admin_secret_status");
  const keyInfo = (secrets as Record<string, { last4?: string; updated_at?: string }> | null)?.anthropic_api_key;
  const aiKey: AiKeyState = { last4: keyInfo?.last4 ?? null, updatedAt: keyInfo?.updated_at ?? null, canStore: secretsKeys().length > 0, fromEnvironment: !!(env().GEMINI_API_KEY ?? env().ANTHROPIC_API_KEY) };
  const meta: SettingsMeta = Object.fromEntries(SETTING_KEYS.map((k) => [k, { updatedAt: stored[k]?.updated_at ?? null, updatedBy: stored[k]?.updated_by ?? null }]));

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Changes apply to everyone within about 30 seconds. Each save asks for your password and is written to the audit log.</p>
      </header>
      <SettingsForm initial={initial} meta={meta} aiKey={aiKey} />
    </div>
  );
}
