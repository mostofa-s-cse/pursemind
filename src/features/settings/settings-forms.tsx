"use client";

import { guard, isNetFailure, isNetworkError, NET_CODES } from "@/lib/net/guard";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useChangeLanguage, useT } from "next-i18next/client";
import { CheckIcon, DownloadIcon, LanguagesIcon, Loader2Icon, LogOutIcon, PlusIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/shared/form";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Icon, IconChip } from "@/components/icon";
import { cn } from "@/lib/utils";
import { enqueueFailureCode, pollJob } from "@/lib/jobs/client";
import type { Category } from "@/types/domain";
import { signOutEverywhere } from "@/features/auth/actions";
import { addCategory, changePassword, deleteCategory, updateProfile } from "./actions";
import { AppSelect } from "@/components/shared/app-select";
import { PasswordInput } from "@/components/shared/password-input";

type Errors = Record<string, string>;

export function ProfileForm({ name, locale }: { name: string; locale: string }) {
  const { t } = useT("settings");
  const { t: tc, i18n } = useT("common");
  const changeLanguage = useChangeLanguage();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const [fullName, setFullName] = useState(name);
  // The language in use right now (the header used to switch it without saving), not only what the profile stored.
  const lang = i18n.resolvedLanguage ?? locale;
  const [switching, startSwitch] = useTransition();

  const pickLanguage = (next: string) => {
    if (next === lang || switching) return;
    startSwitch(async () => {
      const res = await guard(() => updateProfile({ fullName: fullName.trim() || name, locale: next }));
      if (!res.ok && !res.fieldErrors) return void toast.error(tc(res.error));
      await guard(() => changeLanguage(next));
    });
  };

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await guard(() => updateProfile({ fullName, locale: lang }));
          if (res.ok) {
            setErrors({});
            toast.success(tc("state.saved"));
          } else if (res.fieldErrors) setErrors(res.fieldErrors);
          else toast.error(tc(res.error));
        });
      }}
    >
      <Field id="set-name" label={t("profile.name")} error={errors.fullName}>
        <Input id="set-name" className="h-10" value={fullName} maxLength={80} onChange={(e) => setFullName(e.target.value)} />
      </Field>
      <Field id="set-lang" label={tc("language.label")}>
        <div role="radiogroup" aria-label={tc("language.label")} className="grid grid-cols-2 gap-2">
          {(["en", "bn"] as const).map((l) => {
            const active = lang === l;
            return (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={switching}
                onClick={() => pickLanguage(l)}
                className={cn(
                  "flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium backdrop-blur-md transition-all active:scale-95",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-sm dark:border-primary"
                    : "border-foreground/10 bg-foreground/[0.04] text-muted-foreground hover:text-foreground dark:border-white/10 dark:bg-white/[0.06]",
                )}
              >
                {active ? <CheckIcon className="size-4" aria-hidden="true" /> : <LanguagesIcon className="size-4" aria-hidden="true" />}
                <span lang={l}>{tc(`language.${l}`)}</span>
              </button>
            );
          })}
        </div>
      </Field>
      <p className="text-xs text-muted-foreground">{t("profile.currencyNote")}</p>
      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
        {tc("actions.save")}
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const { t } = useT("settings");
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await guard(() => changePassword({ current, password, confirm }));
          if (res.ok) {
            setCurrent("");
            setPassword("");
            setConfirm("");
            setErrors({});
            toast.success(t("password.changed"));
          } else if (isNetFailure(res)) toast.error(tc(res.error));
          else setErrors(res.fieldErrors ?? { password: "validation.passwordShort" });
        });
      }}
    >
      <Field id="set-pass-current" label={t("password.current")} error={errors.current}>
        <PasswordInput id="set-pass-current" autoComplete="current-password" className="h-10" aria-invalid={!!errors.current} value={current} onChange={(e) => setCurrent(e.target.value)} />
      </Field>
      <Field id="set-pass" label={t("password.new")} error={errors.password} hint={t("password.hint")}>
        <PasswordInput id="set-pass" autoComplete="new-password" className="h-10" aria-invalid={!!errors.password} value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Field id="set-pass-confirm" label={t("password.confirm")} error={errors.confirm}>
        <PasswordInput id="set-pass-confirm" autoComplete="new-password" className="h-10" aria-invalid={!!errors.confirm} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Field>
      <Button type="submit" size="lg" variant="outline" disabled={pending || !current || !password || !confirm}>
        {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
        {t("password.change")}
      </Button>
    </form>
  );
}

const SWATCHES = ["#16a34a", "#f97316", "#0ea5e9", "#8b5cf6", "#ec4899", "#eab308", "#14b8a6", "#64748b"];

/** Icons offered for a custom category, grouped loosely by what people track. */
const CATEGORY_ICONS = [
  "shopping-basket", "shopping-cart", "utensils", "coffee", "cake", "bus", "car", "bike", "fuel", "train", "plane",
  "home", "zap", "droplet", "flame", "wifi", "phone", "tv", "wrench", "shopping-bag", "shirt", "scissors", "sparkles",
  "heart-pulse", "pill", "stethoscope", "shield-plus", "graduation-cap", "book-open", "baby", "users", "dog",
  "dumbbell", "clapperboard", "gamepad", "music", "moon-star", "gift", "hand-heart", "hand-coins", "percent", "receipt",
  "store", "truck", "briefcase", "laptop", "banknote", "trending-up", "building", "piggy-bank", "tag",
];

export function CategoryManager({ categories, locale }: { categories: Category[]; locale: string }) {
  const { t } = useT("settings");
  const { t: tc } = useT("common");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [nameBn, setNameBn] = useState("");
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [color, setColor] = useState(SWATCHES[0]);
  const [icon, setIcon] = useState("tag");
  const [errors, setErrors] = useState<Errors>({});

  const label = (c: Category) => (locale === "bn" && c.name_bn ? c.name_bn : c.name);

  return (
    <div className="space-y-5">
      <form
        noValidate
        className="space-y-3 rounded-xl border bg-muted/30 p-3 sm:p-4"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const res = await guard(() => addCategory({ name, nameBn, kind, color, icon }));
            if (res.ok) {
              setName("");
              setNameBn("");
              setIcon("tag");
              setErrors({});
              toast.success(tc("state.saved"));
              router.refresh();
            } else if (res.fieldErrors) setErrors(res.fieldErrors);
            else toast.error(tc(res.error));
          });
        }}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field id="cat-name" label={t("categories.name")} error={errors.name}>
            <Input id="cat-name" className="h-10" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field id="cat-bn" label={t("categories.nameBn")} optional>
            <Input id="cat-bn" lang="bn" className="h-10" value={nameBn} maxLength={60} onChange={(e) => setNameBn(e.target.value)} />
          </Field>
          <Field id="cat-kind" label={t("categories.kind")}>
            <AppSelect id="cat-kind" value={kind} onValueChange={(v) => setKind(v as "expense" | "income")}>
              <option value="expense">{tc("kind.expense")}</option>
              <option value="income">{tc("kind.income")}</option>
            </AppSelect>
          </Field>
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium" id="cat-icon-label">{t("categories.icon")}</p>
          <div role="radiogroup" aria-labelledby="cat-icon-label" className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1.5">
            {CATEGORY_ICONS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={icon === n}
                aria-label={n.replace("-", " ")}
                onClick={() => setIcon(n)}
                className={cn(
                  "grid aspect-square place-items-center rounded-xl border bg-card text-muted-foreground transition-colors hover:text-foreground",
                  icon === n && "border-transparent ring-2 ring-offset-1 ring-offset-background",
                )}
                style={icon === n ? { color, backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)`, ["--tw-ring-color" as string]: color } : undefined}
              >
                <Icon name={n} className="size-[1.1rem]" />
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2" role="group" aria-label={t("categories.color")}>
            {SWATCHES.map((c) => (
              <button key={c} type="button" aria-label={c} aria-pressed={color === c} onClick={() => setColor(c)} className={cn("size-7 rounded-full ring-offset-2 ring-offset-background", color === c && "ring-2 ring-foreground")} style={{ backgroundColor: c }} />
            ))}
          </div>
          <Button type="submit" size="lg" disabled={pending || !name.trim()}>
            {pending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <PlusIcon aria-hidden="true" />}
            {t("categories.add")}
          </Button>
        </div>
      </form>

      {(["expense", "income"] as const).map((k) => (
        <div key={k}>
          <h3 className="mb-2 text-sm font-medium text-muted-foreground">{tc(`kind.${k}`)}</h3>
          <ul className="flex flex-wrap gap-2">
            {categories
              .filter((c) => c.kind === k)
              .map((c) => (
                <li key={c.id} className="flex items-center gap-2 rounded-full border bg-card py-1 ps-3 pe-1 text-sm">
                  <IconChip name={c.icon} color={c.color} className="-ms-2 size-6 !rounded-full" />
                  {label(c)}
                  {c.is_default ? (
                    <span className="me-2 text-[0.65rem] text-muted-foreground">{t("categories.builtin")}</span>
                  ) : (
                    <ConfirmButton
                      label={`${tc("actions.delete")}: ${label(c)}`}
                      description={t("categories.deleteBody")}
                      action={deleteCategory.bind(null, c.id)}
                      variant="ghost"
                      size="icon-sm"
                      iconOnly
                    >
                      <Trash2Icon aria-hidden="true" />
                    </ConfirmButton>
                  )}
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function DataBackup() {
  const { t } = useT("settings");
  const { t: tc } = useT("common");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileText, setFileText] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [pending, startTransition] = useTransition();

  const restore = () =>
    startTransition(async () => {
      const toastId = toast.loading(t("backup.restoring"));
      const fail = (code: string) =>
        toast.error(NET_CODES.has(code) ? t(`common:errors.${code}`) : t(code === "invalid_file" ? "backup.invalid" : ["rate_limited", "busy", "overloaded", "timeout", "feature_disabled"].includes(code) ? `backup.${code}` : "backup.failed"), { id: toastId });
      try {
        const res = await fetch("/api/restore", { method: "POST", body: fileText });
        const started = await res.json().catch(() => ({}));
        if (res.status !== 202) {
          fail(res.status === 429 && started.error === "rate_limited" ? "rate_limited" : enqueueFailureCode(res.status, started.error));
          return;
        }
        setFileText(null);
        const outcome = await pollJob(started.jobId, 600_000);
        if (!outcome.ok) {
          fail(outcome.code);
          return;
        }
        const counts = outcome.result as { transactions?: number };
        toast.success(t("backup.restored", { count: counts.transactions ?? 0 }), { id: toastId });
        router.refresh();
      } catch (error) {
        fail(isNetworkError(error) ? "offline" : "server");
      }
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" size="lg" nativeButton={false} render={<a href="/api/backup" download />}>
          <DownloadIcon aria-hidden="true" />
          {t("backup.download")}
        </Button>
        <Button variant="outline" size="lg" onClick={() => inputRef.current?.click()}>
          <UploadIcon aria-hidden="true" />
          {t("backup.choose")}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setFileName(f.name);
            setFileText(await f.text());
            e.target.value = "";
          }}
        />
      </div>
      <p className="text-xs text-muted-foreground">{t("backup.note")}</p>

      <Dialog open={fileText !== null} onOpenChange={(o) => !o && setFileText(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("backup.confirmTitle")}</DialogTitle>
            <DialogDescription>{t("backup.confirmBody", { file: fileName })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setFileText(null)}>
              {tc("actions.cancel")}
            </Button>
            <Button variant="destructive" size="lg" disabled={pending} onClick={restore}>
              {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
              {t("backup.restore")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function SignOutEverywhere() {
  const { t } = useT("settings");
  const { t: tc } = useT("common");
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button type="button" variant="outline" size="lg" onClick={() => setOpen(true)}>
        <LogOutIcon aria-hidden="true" />
        {t("security.signOutAll")}
      </Button>
      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("security.confirm")}</DialogTitle>
            <DialogDescription>{t("security.signOutAllHint")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" size="lg" disabled={pending} onClick={() => setOpen(false)}>
              {tc("actions.cancel")}
            </Button>
            <Button type="button" size="lg" disabled={pending} onClick={() => startTransition(() => signOutEverywhere())}>
              {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
              {t("security.signOutAll")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
