"use client";

import { useCallback, useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useT } from "next-i18next/client";
import { EyeIcon, EyeOffIcon, Loader2Icon, LockKeyholeIcon, MailCheckIcon, MailIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset, updatePassword } from "./actions";
import { IconField } from "./icon-field";
import { forgotPasswordSchema, resetPasswordSchema } from "./schemas";
import { TurnstileWidget } from "./turnstile-widget";

const FieldError = ({ id, message, t }: { id: string; message?: string; t: (k: string) => string }) =>
  message ? (
    <p id={id} role="alert" className="text-xs text-destructive">
      {t(message)}
    </p>
  ) : null;

export function ForgotPasswordForm() {
  const { t } = useT("auth");
  const [pending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [challenge, setChallenge] = useState(0);
  const onToken = useCallback((v: string) => setToken(v), []);
  const needsToken = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  const { register, handleSubmit, formState: { errors } } = useForm<{ email: string }>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  if (sent) {
    return (
      <div className="space-y-5">
        <p role="status" className="flex gap-3 rounded-xl border bg-card p-4 text-sm text-muted-foreground">
          <MailCheckIcon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          {t("forgot.sent")}
        </p>
        <Link href="/login" className="text-sm font-medium text-primary hover:underline">
          {t("forgot.back")}
        </Link>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((values) => {
        setFormError(null);
        startTransition(async () => {
          const res = await requestPasswordReset(values, token);
          setChallenge((c) => c + 1);
          setToken("");
          if (res.sent) setSent(true);
          else setFormError(res.error ?? "errors.generic");
        });
      })}
    >
      <div className="space-y-1.5">
        <Label htmlFor="fp-email">{t("fields.email")}</Label>
        <IconField icon={MailIcon}>
          <Input id="fp-email" type="email" inputMode="email" autoComplete="email" className="h-11 ps-10" aria-invalid={!!errors.email} aria-describedby={errors.email ? "fp-email-error" : undefined} {...register("email")} />
        </IconField>
        <FieldError id="fp-email-error" message={errors.email?.message} t={t} />
      </div>
      <TurnstileWidget onToken={onToken} resetKey={challenge} />
      {formError && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {t(formError)}
        </p>
      )}
      <Button type="submit" size="lg" className="h-11 w-full rounded-xl text-sm font-semibold shadow-[0_1px_0_0_oklch(1_0_0/0.25)_inset,0_8px_20px_-10px_var(--primary)]" disabled={pending || (needsToken && !token)}>
        {pending && <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />}
        {t("forgot.submit")}
      </Button>
      <p className="text-center text-sm">
        <Link href="/login" className="font-medium text-primary hover:underline">
          {t("forgot.back")}
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const { t } = useT("auth");
  const [pending, startTransition] = useTransition();
  const [show, setShow] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors } } = useForm<{ password: string; confirm: string }>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((values) => {
        setFormError(null);
        startTransition(async () => {
          const res = await updatePassword(values);
          if (res?.error) setFormError(res.error);
        });
      })}
    >
      <div className="space-y-1.5">
        <Label htmlFor="rp-password">{t("reset.password")}</Label>
        <IconField icon={LockKeyholeIcon}>
          <Input id="rp-password" type={show ? "text" : "password"} autoComplete="new-password" className="h-11 ps-10 pe-11" aria-invalid={!!errors.password} aria-describedby="rp-help" {...register("password")} />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? t("fields.hidePassword") : t("fields.showPassword")}
            className="absolute end-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
          >
            {show ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
          </button>
        </IconField>
        <p id="rp-help" role={errors.password ? "alert" : undefined} className={errors.password ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
          {errors.password ? t(errors.password.message ?? "errors.weakPassword") : t("fields.passwordHint")}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rp-confirm">{t("reset.confirm")}</Label>
        <IconField icon={LockKeyholeIcon}>
          <Input id="rp-confirm" type={show ? "text" : "password"} autoComplete="new-password" className="h-11 ps-10" aria-invalid={!!errors.confirm} aria-describedby={errors.confirm ? "rp-confirm-error" : undefined} {...register("confirm")} />
        </IconField>
        <FieldError id="rp-confirm-error" message={errors.confirm?.message} t={t} />
      </div>
      {formError && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {t(formError)}{" "}
          {formError === "errors.linkExpired" && (
            <Link href="/forgot-password" className="font-medium underline">
              {t("forgot.title")}
            </Link>
          )}
        </p>
      )}
      <Button type="submit" size="lg" className="h-11 w-full rounded-xl text-sm font-semibold shadow-[0_1px_0_0_oklch(1_0_0/0.25)_inset,0_8px_20px_-10px_var(--primary)]" disabled={pending}>
        {pending && <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />}
        {t("reset.submit")}
      </Button>
    </form>
  );
}
