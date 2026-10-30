"use client";

import { useCallback, useState, useTransition } from "react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useT } from "next-i18next/client";
import { EyeIcon, EyeOffIcon, Loader2Icon, LockKeyholeIcon, MailIcon, UserRoundIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, signUp } from "./actions";
import { IconField } from "./icon-field";
import { TurnstileWidget } from "./turnstile-widget";
import { signInSchema, signUpSchema } from "./schemas";

type Values = { email: string; password: string; fullName?: string; acceptTerms?: boolean };

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const { t } = useT("auth");
  const isSignup = mode === "signup";
  const [pending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmEmail, setConfirmEmail] = useState(false);
  const [token, setToken] = useState("");
  const [challenge, setChallenge] = useState(0);
  const onToken = useCallback((t: string) => setToken(t), []);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(isSignup ? signUpSchema : signInSchema) as never,
    defaultValues: { email: "", password: "", fullName: "", acceptTerms: false },
  });

  const onSubmit = (values: Values) => {
    setFormError(null);
    startTransition(async () => {
      const result = isSignup ? await signUp(values, token) : await signIn(values, next, token);
      setChallenge((c) => c + 1); // tokens are single use
      setToken("");
      if (result?.error) setFormError(result.error);
      if (result?.confirmEmail) setConfirmEmail(true);
    });
  };

  if (confirmEmail) {
    return (
      <p role="status" className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        {t("signup.checkEmail")}
      </p>
    );
  }

  const fieldError = (key?: string) => (key ? t(key) : null);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {isSignup && (
        <div className="space-y-1.5">
          <Label htmlFor="fullName">{t("fields.name")}</Label>
          <IconField icon={UserRoundIcon}>
            <Input
              id="fullName"
              autoComplete="name"
              className="h-11 ps-10"
              aria-invalid={!!errors.fullName}
              aria-describedby={errors.fullName ? "fullName-error" : undefined}
              {...register("fullName")}
            />
          </IconField>
          {errors.fullName && (
            <p id="fullName-error" role="alert" className="text-xs text-destructive">
              {fieldError(errors.fullName.message)}
            </p>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="email">{t("fields.email")}</Label>
        <IconField icon={MailIcon}>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            className="h-11 ps-10"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...register("email")}
          />
        </IconField>
        {errors.email && (
          <p id="email-error" role="alert" className="text-xs text-destructive">
            {fieldError(errors.email.message)}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">{t("fields.password")}</Label>
        <IconField icon={LockKeyholeIcon}>
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete={isSignup ? "new-password" : "current-password"}
            className="h-11 ps-10 pe-11"
            aria-invalid={!!errors.password}
            aria-describedby="password-help"
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? t("fields.hidePassword") : t("fields.showPassword")}
            className="absolute end-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
          >
            {showPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
          </button>
        </IconField>
        {!isSignup && (
          <div className="text-end">
            <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
              {t("forgot.link")}
            </Link>
          </div>
        )}
        <p id="password-help" className={errors.password ? "text-xs text-destructive" : "text-xs text-muted-foreground"} role={errors.password ? "alert" : undefined}>
          {errors.password ? fieldError(errors.password.message) : isSignup ? t("fields.passwordHint") : null}
        </p>
      </div>

      {isSignup && (
        <div className="space-y-1.5">
          <div className="flex items-start gap-2.5">
            <Controller
              control={control}
              name="acceptTerms"
              render={({ field }) => (
                <Checkbox
                  id="acceptTerms"
                  checked={!!field.value}
                  onCheckedChange={(v) => field.onChange(v === true)}
                  aria-invalid={!!errors.acceptTerms}
                  aria-describedby={errors.acceptTerms ? "acceptTerms-error" : undefined}
                  className="mt-0.5"
                />
              )}
            />
            <Label htmlFor="acceptTerms" className="block text-sm font-normal leading-snug text-muted-foreground">
              {t("signup.consentCheck")
                .split(/(\[terms\]|\[privacy\])/)
                .map((part, i) =>
                  part === "[terms]" ? (
                    <Link key={i} href="/terms" target="_blank" className="font-medium text-foreground underline underline-offset-2">
                      {t("signup.termsLink")}
                    </Link>
                  ) : part === "[privacy]" ? (
                    <Link key={i} href="/privacy" target="_blank" className="font-medium text-foreground underline underline-offset-2">
                      {t("signup.privacyLink")}
                    </Link>
                  ) : (
                    part
                  ),
                )}
            </Label>
          </div>
          {errors.acceptTerms && (
            <p id="acceptTerms-error" role="alert" className="text-xs text-destructive">
              {fieldError(errors.acceptTerms.message)}
            </p>
          )}
        </div>
      )}

      <TurnstileWidget onToken={onToken} resetKey={challenge} />

      {formError && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {t(formError)}
        </p>
      )}

      <Button type="submit" size="lg" className="h-11 w-full rounded-xl text-sm font-semibold shadow-[0_1px_0_0_oklch(1_0_0/0.25)_inset,0_8px_20px_-10px_var(--primary)]" disabled={pending || (!!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !token)}>
        {pending && <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />}
        {isSignup ? t("signup.submit") : t("login.submit")}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        {isSignup ? t("signup.haveAccount") : t("login.noAccount")}{" "}
        <Link href={isSignup ? "/login" : "/signup"} className="font-medium text-primary hover:underline">
          {isSignup ? t("signup.signInLink") : t("login.signUpLink")}
        </Link>
      </p>
    </form>
  );
}
