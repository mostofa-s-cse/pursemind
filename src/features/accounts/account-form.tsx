"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { ChevronDownIcon, Loader2Icon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, MoneyInput } from "@/components/shared/form";
import { cn } from "@/lib/utils";
import { ACCOUNT_TYPES, PROVIDERS, type Account } from "@/types/domain";
import { saveAccount } from "./actions";
import { formatCardNumber, formatExpiry } from "./card";
import { accountSchema, CARD_TYPES, PROVIDER_COLORS, SWATCHES, TYPE_ICONS, type AccountFormInput, type AccountValues } from "./schemas";
import { AppSelect } from "@/components/shared/app-select";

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
      color: account?.color ?? SWATCHES[0],
      icon: account?.icon ?? TYPE_ICONS.bank,
      bankName: account?.bank_name ?? "",
      accountNumber: account?.account_number ?? "",
      accountHolder: account?.account_holder ?? "",
      branchName: account?.branch_name ?? "",
      bankAddress: account?.bank_address ?? "",
      cardNumber: formatCardNumber(account?.card_number ?? account?.card_last4 ?? ""),
      cardExpiry: account?.card_expiry ?? "",
      cardType: (account?.card_type as AccountFormInput["cardType"]) ?? "",
    },
  });
  const { register, control, watch, setValue, setError, getValues, handleSubmit, formState: { errors } } = form;
  const type = watch("type");
  const color = watch("color");
  const showProvider = type === "mobile_wallet" || type === "bank";
  const showBank = type === "bank" || type === "savings";
  // Open the optional section by default when editing an account that already has details.
  const hasDetails = !!(account?.bank_name || account?.account_number || account?.account_holder || account?.branch_name || account?.bank_address || account?.card_last4);

  const submit = () =>
    startTransition(async () => {
      const res = await guard(() => saveAccount(account?.id ?? null, getValues()));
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
              <AppSelect
                id="acc-type"
                value={field.value}
                onValueChange={(v) => {
                  field.onChange(v);
                  setValue("icon", TYPE_ICONS[v as keyof typeof TYPE_ICONS] ?? "wallet");
                }}
              >
                {ACCOUNT_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {t(`accounts.types.${v}`)}
                  </option>
                ))}
              </AppSelect>
            )}
          />
        </Field>

        {showProvider && (
          <Field id="acc-provider" label={t("accounts.provider")} optional>
            <Controller
              control={control}
              name="provider"
              render={({ field }) => (
                <AppSelect
                  id="acc-provider"
                  value={field.value ?? ""}
                  onValueChange={(v) => {
                    field.onChange(v);
                    const c = PROVIDER_COLORS[v];
                    if (c) setValue("color", c);
                  }}
                >
                  <option value="">—</option>
                  {PROVIDERS.map((v) => (
                    <option key={v} value={v}>
                      {t(`accounts.providers.${v}`)}
                    </option>
                  ))}
                </AppSelect>
              )}
            />
          </Field>
        )}
      </div>

      <div className="grid gap-4">
        <Field id="acc-opening" label={t("accounts.openingBalance")} error={errors.openingBalance?.message} hint={account ? t("accounts.openingHintEdit") : t("accounts.openingHint")}>
          <MoneyInput id="acc-opening" aria-invalid={!!errors.openingBalance} {...register("openingBalance")} />
        </Field>
      </div>

      {showBank && (
        <details open={hasDetails} className="group rounded-xl border bg-muted/30 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-sm font-medium">
            <span>
              {t("accounts.bankDetails")} <span className="text-xs font-normal text-muted-foreground">({tc("state.optional")})</span>
            </span>
            <ChevronDownIcon className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="space-y-4 border-t px-3.5 py-4">
            <p className="text-xs text-muted-foreground">{t("accounts.bankDetailsHint")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="acc-bank" label={t("accounts.bankName")} error={errors.bankName?.message} optional>
                <Input id="acc-bank" className="h-10" maxLength={80} autoComplete="off" {...register("bankName")} />
              </Field>
              <Field id="acc-number" label={t("accounts.accountNumber")} error={errors.accountNumber?.message} optional>
                <Input id="acc-number" className="num h-10" maxLength={40} autoComplete="off" inputMode="text" {...register("accountNumber")} />
              </Field>
              <Field id="acc-holder" label={t("accounts.accountHolder")} error={errors.accountHolder?.message} optional>
                <Input id="acc-holder" className="h-10" maxLength={80} autoComplete="off" {...register("accountHolder")} />
              </Field>
              <Field id="acc-branch" label={t("accounts.branchName")} error={errors.branchName?.message} optional>
                <Input id="acc-branch" className="h-10" maxLength={80} autoComplete="off" {...register("branchName")} />
              </Field>
            </div>
            <Field id="acc-address" label={t("accounts.bankAddress")} error={errors.bankAddress?.message} optional>
              <Textarea id="acc-address" rows={2} maxLength={200} {...register("bankAddress")} />
            </Field>

            <div className="space-y-4 border-t pt-4">
              <p className="text-sm font-medium">{t("accounts.cardDetails")}</p>
              <Field id="acc-card" label={t("accounts.cardNumber")} error={errors.cardNumber?.message} hint={t("accounts.cardNumberHint")} optional>
                <Controller
                  control={control}
                  name="cardNumber"
                  render={({ field }) => (
                    <Input
                      id="acc-card"
                      className="num h-10"
                      inputMode="numeric"
                      maxLength={23}
                      autoComplete="off"
                      placeholder="1234 5678 9012 3456"
                      aria-invalid={!!errors.cardNumber}
                      value={field.value ?? ""}
                      onBlur={field.onBlur}
                      onChange={(e) => field.onChange(formatCardNumber(e.target.value))}
                    />
                  )}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="acc-expiry" label={t("accounts.cardExpiry")} error={errors.cardExpiry?.message} optional>
                  <Controller
                    control={control}
                    name="cardExpiry"
                    render={({ field }) => (
                      <Input
                        id="acc-expiry"
                        className="num h-10"
                        inputMode="numeric"
                        maxLength={5}
                        autoComplete="off"
                        placeholder="MM/YY"
                        value={field.value ?? ""}
                        onBlur={field.onBlur}
                        onChange={(e) => field.onChange(formatExpiry(e.target.value))}
                      />
                    )}
                  />
                </Field>
                <Field id="acc-card-type" label={t("accounts.cardType")} optional>
                  <Controller
                    control={control}
                    name="cardType"
                    render={({ field }) => (
                      <AppSelect id="acc-card-type" value={field.value ?? ""} onValueChange={field.onChange}>
                        <option value="">—</option>
                        {CARD_TYPES.map((v) => (
                          <option key={v} value={v}>
                            {t(`accounts.cardTypes.${v}`)}
                          </option>
                        ))}
                      </AppSelect>
                    )}
                  />
                </Field>
              </div>
            </div>
          </div>
        </details>
      )}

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
