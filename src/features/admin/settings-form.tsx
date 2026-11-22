"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { clearAiKey, saveAiKey, saveSetting } from "./actions";
import type { SettingKey } from "./settings-schemas";
import { RATE_LIMIT_FIELDS, type RateLimitField } from "@/lib/settings/schema";
import { AppSelect } from "@/components/shared/app-select";

/** What the page hands each card: the current values as the form edits them (strings and booleans), plus who changed it last. */
export type SettingsFormState = {
  signup_policy: { mode: "open" | "closed" | "domains"; domains: string };
  blocklist: { emails: string; domains: string };
  features: { ai: boolean; export: boolean; restore: boolean; receipt_scan: boolean };
  ai_limits: { model: string; insights_per_hour: string; chat_per_hour: string; receipt_per_hour: string };
  rate_limits: Record<RateLimitField, string>;
  maintenance: { enabled: boolean; message_en: string; message_bn: string };
  announcement: { enabled: boolean; level: "info" | "warning"; text_en: string; text_bn: string };
  defaults: { language: "auto" | "en" | "bn"; theme: "light" | "dark" | "system" };
  deletion: { grace_days: "15" | "30" };
};
/** Whether an AI key is stored (never the key itself), and whether the server can encrypt one. */
export type AiKeyState = { last4: string | null; updatedAt: string | null; canStore: boolean; fromEnvironment: boolean };
export type SettingsMeta = Partial<Record<SettingKey, { updatedAt: string | null; updatedBy: string | null }>>;

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function SwitchRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-0.5">
        <Label htmlFor={id}>{label}</Label>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/** One card per setting: its own fields, its own "Your password" and its own Save, so a change is always deliberate. */
function SettingCard<K extends SettingKey>({
  settingKey,
  title,
  description,
  meta,
  value,
  children,
  warning,
  errors,
  setErrors,
}: {
  settingKey: K;
  title: string;
  description: string;
  meta?: { updatedAt: string | null; updatedBy: string | null };
  value: SettingsFormState[K];
  children: React.ReactNode;
  warning?: string;
  errors: Record<string, string>;
  setErrors: (e: Record<string, string>) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      setErrors({});
      setFormError(null);
      const res = await guard(() => saveSetting({ key: settingKey, value, password }));
      if (!res.ok) {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        setFormError(res.fieldErrors ? null : res.error);
        return;
      }
      setPassword("");
      toast.success(`${title} saved`);
      router.refresh();
    });
  };

  return (
    <Card>
      <form onSubmit={submit} className="contents">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
          {meta?.updatedAt && (
            <p className="text-xs text-muted-foreground">
              Last changed {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(meta.updatedAt))}
              {meta.updatedBy ? ` by ${meta.updatedBy.slice(0, 8)}` : ""}
            </p>
          )}
        </CardHeader>
        <CardContent className="flex-1 space-y-4">
          {children}
          {warning && <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">{warning}</p>}
        </CardContent>
        <CardFooter className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1 space-y-1.5">
            <Label htmlFor={`${settingKey}-password`}>Your password</Label>
            <Input
              id={`${settingKey}-password`}
              type="password"
              autoComplete="current-password"
              className="h-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!errors.password}
            />
            {errors.password && (
              <p role="alert" className="text-xs text-destructive">
                {errors.password}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" disabled={pending || !password}>
            {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
            Save
          </Button>
          {formError && (
            <p role="alert" className="w-full text-sm text-destructive">
              {formError}
            </p>
          )}
        </CardFooter>
      </form>
    </Card>
  );
}

/** The AI key is write-only: it is encrypted on the server and only its last four characters are ever shown again. */
function AiKeyCard({ state }: { state: AiKeyState }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [key, setKey] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const run = (call: () => ReturnType<typeof saveAiKey>, done: string) =>
    startTransition(async () => {
      setErrors({});
      setFormError(null);
      const res = await guard(call);
      if (!res.ok) {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        setFormError(res.fieldErrors ? null : res.error);
        return;
      }
      setKey("");
      setPassword("");
      toast.success(done);
      router.refresh();
    });

  return (
    <Card>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveAiKey({ key, password }), "AI key saved");
        }}
        className="contents"
      >
        <CardHeader>
          <CardTitle>AI key</CardTitle>
          <CardDescription>The API key used for insights, chat and receipt scanning: an Anthropic key (sk-ant-…) or a Google AI Studio Gemini key. A key saved here replaces the one in the server environment.</CardDescription>
          <p className="text-xs text-muted-foreground">
            {state.last4
              ? `A key ending in ${state.last4} is stored${state.updatedAt ? `, saved ${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(state.updatedAt))}` : ""}.`
              : state.fromEnvironment
                ? "No key saved here; the one in the server environment is in use."
                : "No key is set, so AI features show a setup notice."}
          </p>
        </CardHeader>
        <CardContent className="flex-1 space-y-4">
          <Field id="ai-key" label="New key" hint="Paste it once. It is encrypted before it is stored and cannot be shown again." error={errors.key}>
            <Input id="ai-key" type="password" autoComplete="off" spellCheck={false} className="h-10" placeholder="sk-ant-… or AQ.…" value={key} onChange={(e) => setKey(e.target.value)} aria-invalid={!!errors.key} disabled={!state.canStore} />
          </Field>
          {!state.canStore && (
            <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              Saving is off until the server has SECRETS_ENCRYPTION_KEY (run <code>openssl rand -base64 32</code>, put the result in the environment of the web app and the worker, restart). The key is encrypted with it, so a copy of the database alone is useless.
            </p>
          )}
        </CardContent>
        <CardFooter className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1 space-y-1.5">
            <Label htmlFor="ai-key-password">Your password</Label>
            <Input id="ai-key-password" type="password" autoComplete="current-password" className="h-10" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} />
            {errors.password && (
              <p role="alert" className="text-xs text-destructive">
                {errors.password}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" disabled={pending || !state.canStore || !key || !password}>
            {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
            Save key
          </Button>
          {state.last4 && (
            <Button type="button" variant="outline" size="lg" disabled={pending || !password} onClick={() => run(() => clearAiKey({ password }), "Stored AI key removed")}>
              Remove stored key
            </Button>
          )}
          {formError && (
            <p role="alert" className="w-full text-sm text-destructive">
              {formError}
            </p>
          )}
        </CardFooter>
      </form>
    </Card>
  );
}

const MODE_HINT: Record<SettingsFormState["signup_policy"]["mode"], string> = {
  open: "Anyone can create an account.",
  closed: "Nobody can sign up, including through the auth API. To add someone, open sign-ups briefly.",
  domains: "Only email addresses on the listed domains can sign up.",
};

export function SettingsForm({ initial, meta, aiKey }: { initial: SettingsFormState; meta: SettingsMeta; aiKey: AiKeyState }) {
  const [signup, setSignup] = useState(initial.signup_policy);
  const [block, setBlock] = useState(initial.blocklist);
  const [features, setFeatures] = useState(initial.features);
  const [ai, setAi] = useState(initial.ai_limits);
  const [rate, setRate] = useState(initial.rate_limits);
  const [maint, setMaint] = useState(initial.maintenance);
  const [ann, setAnn] = useState(initial.announcement);
  const [defaults, setDefaults] = useState(initial.defaults);
  const [deletion, setDeletion] = useState(initial.deletion);
  const [e, setE] = useState<Record<SettingKey, Record<string, string>>>({ signup_policy: {}, blocklist: {}, features: {}, ai_limits: {}, rate_limits: {}, maintenance: {}, announcement: {}, defaults: {}, deletion: {} });
  const errorsFor = (k: SettingKey) => ({ errors: e[k], setErrors: (v: Record<string, string>) => setE((s) => ({ ...s, [k]: v })) });

  return (
    <div className="grid gap-4 @4xl/main:grid-cols-2">
      <SettingCard settingKey="signup_policy" title="Sign-ups" description="Who is allowed to create an account." meta={meta.signup_policy} value={signup} {...errorsFor("signup_policy")}>
        <Field id="signup-mode" label="Policy" hint={MODE_HINT[signup.mode]}>
          <AppSelect id="signup-mode" value={signup.mode} onValueChange={(v) => setSignup({ ...signup, mode: v as typeof signup.mode })}>
            <option value="open">Open</option>
            <option value="domains">Only listed email domains</option>
            <option value="closed">Closed</option>
          </AppSelect>
        </Field>
        <Field id="signup-domains" label="Allowed domains" hint="One per line, for example example.com. Used only with the domain policy." error={e.signup_policy["value.domains"]}>
          <Textarea id="signup-domains" rows={3} value={signup.domains} onChange={(ev) => setSignup({ ...signup, domains: ev.target.value })} aria-invalid={!!e.signup_policy["value.domains"]} />
        </Field>
      </SettingCard>

      <SettingCard
        settingKey="blocklist"
        title="Blocked addresses"
        description="These emails and domains can never sign up."
        meta={meta.blocklist}
        value={block}
        warning="The list is not written to the audit log, only its size."
        {...errorsFor("blocklist")}
      >
        <Field id="block-emails" label="Emails" hint="One per line. Up to 200." error={e.blocklist["value.emails"]}>
          <Textarea id="block-emails" rows={3} value={block.emails} onChange={(ev) => setBlock({ ...block, emails: ev.target.value })} aria-invalid={!!e.blocklist["value.emails"]} />
        </Field>
        <Field id="block-domains" label="Domains" hint="One per line. Up to 100." error={e.blocklist["value.domains"]}>
          <Textarea id="block-domains" rows={3} value={block.domains} onChange={(ev) => setBlock({ ...block, domains: ev.target.value })} aria-invalid={!!e.blocklist["value.domains"]} />
        </Field>
      </SettingCard>

      <SettingCard settingKey="features" title="Feature switches" description="Turn a feature off for everyone. People see a short 'unavailable' message." meta={meta.features} value={features} {...errorsFor("features")}>
        <SwitchRow id="f-ai" label="AI insights and chat" checked={features.ai} onChange={(v) => setFeatures({ ...features, ai: v })} />
        <SwitchRow id="f-receipt" label="Receipt scanning" checked={features.receipt_scan} onChange={(v) => setFeatures({ ...features, receipt_scan: v })} />
        <SwitchRow id="f-export" label="Reports and data export" checked={features.export} onChange={(v) => setFeatures({ ...features, export: v })} />
        <SwitchRow id="f-restore" label="Backup restore" checked={features.restore} onChange={(v) => setFeatures({ ...features, restore: v })} />
      </SettingCard>

      <SettingCard
        settingKey="ai_limits"
        title="AI model and limits"
        description="Leave a box blank to use the built-in default."
        meta={meta.ai_limits}
        value={ai}
        warning="Limits are per user, per hour. The model applies to the web app and the worker within about 30 seconds."
        {...errorsFor("ai_limits")}
      >
        <Field id="ai-model" label="Model id" hint="For example claude-opus-5-5." error={e.ai_limits["value.model"]}>
          <Input id="ai-model" className="h-10" autoComplete="off" value={ai.model} onChange={(ev) => setAi({ ...ai, model: ev.target.value })} aria-invalid={!!e.ai_limits["value.model"]} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              ["insights_per_hour", "Insights"],
              ["chat_per_hour", "Chat"],
              ["receipt_per_hour", "Receipts"],
            ] as const
          ).map(([k, label]) => (
            <Field key={k} id={`ai-${k}`} label={`${label} per hour`} error={e.ai_limits[`value.${k}`]}>
              <Input id={`ai-${k}`} inputMode="numeric" className="h-10" value={ai[k]} onChange={(ev) => setAi({ ...ai, [k]: ev.target.value })} aria-invalid={!!e.ai_limits[`value.${k}`]} />
            </Field>
          ))}
        </div>
      </SettingCard>

      <AiKeyCard state={aiKey} />

      <SettingCard
        settingKey="defaults"
        title="Site defaults"
        description="Language and theme for everyone who has not picked their own. People who choose a language or switch the theme keep their choice."
        meta={meta.defaults}
        value={defaults}
        warning="A visitor's first page load follows these. It applies within about 30 seconds of saving."
        {...errorsFor("defaults")}
      >
        <Field id="def-language" label="Default language" error={e.defaults["value.language"]}>
          <AppSelect id="def-language" value={defaults.language} onValueChange={(v) => setDefaults({ ...defaults, language: v as typeof defaults.language })}>
            <option value="auto">Follow the visitor’s browser</option>
            <option value="en">English</option>
            <option value="bn">বাংলা (Bangla)</option>
          </AppSelect>
        </Field>
        <Field id="def-theme" label="Default theme" hint="Light and dark apply to everyone; System follows each person's device." error={e.defaults["value.theme"]}>
          <AppSelect id="def-theme" value={defaults.theme} onValueChange={(v) => setDefaults({ ...defaults, theme: v as typeof defaults.theme })}>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="system">Follow the device</option>
          </AppSelect>
        </Field>
      </SettingCard>

      <SettingCard
        settingKey="deletion"
        title="Deleting a user"
        description="When an admin deletes a user, the account is suspended at once and removed for good only after this many days. Until then it can be restored."
        meta={meta.deletion}
        value={deletion}
        warning="The person's own Delete account button in Settings is unchanged: it removes the account right away."
        {...errorsFor("deletion")}
      >
        <Field id="del-days" label="Keep a deleted user for" error={e.deletion["value.grace_days"]}>
          <AppSelect id="del-days" value={deletion.grace_days} onValueChange={(v) => setDeletion({ grace_days: v as typeof deletion.grace_days })}>
            <option value="15">15 days</option>
            <option value="30">1 month (30 days)</option>
          </AppSelect>
        </Field>
      </SettingCard>

      <SettingCard
        settingKey="rate_limits"
        title="Rate limits"
        description="How much one person can do before they are slowed down. Leave a box blank to use the built-in default."
        meta={meta.rate_limits}
        value={rate}
        warning="Sign-in, two-step code and password-reset limits are fixed on purpose and cannot be changed here. Each number is limited to a safe range."
        {...errorsFor("rate_limits")}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(RATE_LIMIT_FIELDS) as RateLimitField[]).map((k) => (
            <Field key={k} id={`rl-${k}`} label={`${RATE_LIMIT_FIELDS[k].label} per ${RATE_LIMIT_FIELDS[k].unit}`} hint={`${RATE_LIMIT_FIELDS[k].min} to ${RATE_LIMIT_FIELDS[k].max}`} error={e.rate_limits[`value.${k}`]}>
              <Input id={`rl-${k}`} inputMode="numeric" className="h-10" value={rate[k]} onChange={(ev) => setRate({ ...rate, [k]: ev.target.value })} aria-invalid={!!e.rate_limits[`value.${k}`]} />
            </Field>
          ))}
        </div>
      </SettingCard>

      <SettingCard
        settingKey="maintenance"
        title="Maintenance mode"
        description="People can look around but not change anything. Sign-in and the admin area keep working."
        meta={meta.maintenance}
        value={maint}
        warning="While on, every write by a normal user is blocked, including sign-out. They can simply close the tab."
        {...errorsFor("maintenance")}
      >
        <SwitchRow id="m-on" label="Maintenance mode is on" checked={maint.enabled} onChange={(v) => setMaint({ ...maint, enabled: v })} />
        <Field id="m-en" label="Message (English)" hint="Blank uses a standard message." error={e.maintenance["value.message_en"]}>
          <Textarea id="m-en" rows={2} maxLength={300} value={maint.message_en} onChange={(ev) => setMaint({ ...maint, message_en: ev.target.value })} />
        </Field>
        <Field id="m-bn" label="Message (Bangla)" error={e.maintenance["value.message_bn"]}>
          <Textarea id="m-bn" rows={2} maxLength={300} value={maint.message_bn} onChange={(ev) => setMaint({ ...maint, message_bn: ev.target.value })} />
        </Field>
      </SettingCard>

      <SettingCard settingKey="announcement" title="Announcement banner" description="A line shown at the top of every page." meta={meta.announcement} value={ann} {...errorsFor("announcement")}>
        <SwitchRow id="a-on" label="Show the banner" checked={ann.enabled} onChange={(v) => setAnn({ ...ann, enabled: v })} />
        <Field id="a-level" label="Style">
          <AppSelect id="a-level" value={ann.level} onValueChange={(v) => setAnn({ ...ann, level: v as typeof ann.level })}>
            <option value="info">Information</option>
            <option value="warning">Warning</option>
          </AppSelect>
        </Field>
        <Field id="a-en" label="Text (English)" error={e.announcement["value.text_en"]}>
          <Textarea id="a-en" rows={2} maxLength={300} value={ann.text_en} onChange={(ev) => setAnn({ ...ann, text_en: ev.target.value })} />
        </Field>
        <Field id="a-bn" label="Text (Bangla)" error={e.announcement["value.text_bn"]}>
          <Textarea id="a-bn" rows={2} maxLength={300} value={ann.text_bn} onChange={(ev) => setAnn({ ...ann, text_bn: ev.target.value })} />
        </Field>
      </SettingCard>
    </div>
  );
}
