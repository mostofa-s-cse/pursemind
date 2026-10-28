"use client";

import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, MoneyInput } from "@/components/shared/form";
import { cn } from "@/lib/utils";
import { ACCOUNT_TYPES, PROVIDERS, type Account } from "@/types/domain";
import { saveAccount } from "./actions";
import { accountSchema, PROVIDER_COLORS, SWATCHES, TYPE_ICONS, type AccountFormInput, type AccountValues } from "./schemas";

export function AccountFormButton({
  account,
  variant = "default",
  children,
  iconOnly,
}: {
  account?: Account;
  variant?: "default" | "outline" | "ghost" | "secondary";
  children?: React.ReactNode;
  iconOnly?: boolean;
}) {
  const { t } = useT("finance");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={iconOnly ? "icon-lg" : "lg"} onClick={() => setOpen(true)} aria-label={iconOnly ? t("accounts.edit") : undefined}>
        {children ?? (
          <>
            <PlusIcon aria-hidden="true" />
            {t("accounts.add")}
          </>
        )}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          {open && <AccountForm account={account} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function AccountForm({ account, onDone }: { account?: Account; onDone: () => void }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();

  const form = useForm<AccountFormInput, unknown, AccountValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      name: account?.name ?? "",
      type: (account?.type as AccountFormInput["type"]) ?? "bank",
      provider: (account?.provider as AccountFormInput["provider"]) ?? "",
      openingBalance: account ? String(account.opening_balance) : "",
      accountLast4: account?.account_last4 ?? "",
      color: account?.color ?? SWATCHES[0],
      icon: account?.icon ?? TYPE_ICONS.bank,
    },
  });
  const { register, control, watch, setValue, setError, getValues, handleSubmit, formState: { errors } } = form;
  const type = watch("type");
  const color = watch("color");
  const showProvider = type === "mobile_wallet" || type === "bank";

  const submit = () =>
    startTransition(async () => {
      const res = await saveAccount(account?.id ?? null, getValues());
      if (res.ok) {
        toast.success(tc("state.saved"));
        onDone();
      } else if (res.fieldErrors) {
        for (const [f, message] of Object.entries(res.fieldErrors)) setError(f as keyof AccountFormInput, { message });
      } else {
        toast.error(tc(res.error));
      }
    });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{account ? t("accounts.edit") : t("accounts.add")}</DialogTitle>
        <DialogDescription>{t("accounts.formHint")}</DialogDescription>
      </DialogHeader>

      <Field id="acc-name" label={t("accounts.name")} error={errors.name?.message}>
        <Input id="acc-name" className="h-10" autoFocus maxLength={80} aria-invalid={!!errors.name} {...register("name")} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="acc-type" label={t("accounts.type")}>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <NativeSelect
                id="acc-type"
                value={field.value}
                onChange={(e) => {
                  field.onChange(e.target.value);
                  setValue("icon", TYPE_ICONS[e.target.value as keyof typeof TYPE_ICONS] ?? "wallet");
                }}
              >
                {ACCOUNT_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {t(`accounts.types.${v}`)}
                  </option>
                ))}
              </NativeSelect>
            )}
          />
        </Field>

        {showProvider && (
          <Field id="acc-provider" label={t("accounts.provider")} optional>
            <Controller
              control={control}
              name="provider"
              render={({ field }) => (
                <NativeSelect
                  id="acc-provider"
                  value={field.value ?? ""}
                  onChange={(e) => {
                    field.onChange(e.target.value);
                    const c = PROVIDER_COLORS[e.target.value];
                    if (c) setValue("color", c);
                  }}
                >
                  <option value="">—</option>
                  {PROVIDERS.map((v) => (
                    <option key={v} value={v}>
                      {t(`accounts.providers.${v}`)}
                    </option>
                  ))}
                </NativeSelect>
              )}
            />
          </Field>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="acc-opening" label={t("accounts.openingBalance")} error={errors.openingBalance?.message} hint={account ? t("accounts.openingHintEdit") : t("accounts.openingHint")}>
          <MoneyInput id="acc-opening" aria-invalid={!!errors.openingBalance} {...register("openingBalance")} />
        </Field>
        <Field id="acc-last4" label={t("accounts.last4")} error={errors.accountLast4?.message} hint={t("accounts.last4Hint")} optional>
          <Input id="acc-last4" className="num h-10" inputMode="numeric" maxLength={4} placeholder="1234" {...register("accountLast4")} />
        </Field>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("accounts.color")}</legend>
        <div className="flex flex-wrap gap-2">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              aria-pressed={color === c}
              onClick={() => setValue("color", c)}
              className={cn("size-8 rounded-full ring-offset-2 ring-offset-background transition-transform hover:scale-110", color === c && "ring-2 ring-foreground")}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </fieldset>

      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onDone}>
          {tc("actions.cancel")}
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          {pending ? tc("actions.saving") : tc("actions.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
