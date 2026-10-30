"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { ArrowLeftRightIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, MoneyInput } from "@/components/shared/form";
import { formatMoney, normalizeNumberInput, toPaisa } from "@/lib/money";
import { today } from "@/lib/dates";
import type { Account } from "@/types/domain";
import { createTransfer } from "./actions";
import { transferSchema, type TransferFormInput, type TransferValues } from "./schemas";
import { FormSelect, FormDate } from "@/components/shared/form-controls";

export function TransferFormButton({ accounts, locale }: { accounts: Account[]; locale: string }) {
  const { t } = useT("finance");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="lg" onClick={() => setOpen(true)} disabled={accounts.length < 2}>
        <ArrowLeftRightIcon aria-hidden="true" />
        {t("transfers.new")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          {open && <TransferForm accounts={accounts} locale={locale} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TransferForm({ accounts, locale, onDone }: { accounts: Account[]; locale: string; onDone: () => void }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();

  const form = useForm<TransferFormInput, unknown, TransferValues>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      fromAccountId: accounts[0]?.id ?? "",
      toAccountId: accounts[1]?.id ?? "",
      amount: "",
      fee: "",
      date: today(),
      description: "",
      requestId: crypto.randomUUID(),
    },
  });
  const { register, control, watch, setError, getValues, handleSubmit, formState: { errors } } = form;

  const from = accounts.find((a) => a.id === watch("fromAccountId"));
  const amount = toPaisa(normalizeNumberInput(watch("amount") || "0"));
  const fee = toPaisa(normalizeNumberInput(watch("fee") || "0"));
  const insufficient = from ? amount + fee > toPaisa(from.current_balance) : false;

  const submit = () =>
    startTransition(async () => {
      const res = await guard(() => createTransfer(getValues()));
      if (res.ok) {
        toast.success(t("transfers.done"));
        onDone();
      } else if (res.fieldErrors) {
        for (const [f, message] of Object.entries(res.fieldErrors)) setError(f as keyof TransferFormInput, { message });
      } else toast.error(tc(res.error));
    });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{t("transfers.new")}</DialogTitle>
        <DialogDescription>{t("transfers.formHint")}</DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="tr-from" label={t("transfers.from")} error={errors.fromAccountId?.message}>
          <FormSelect control={control} name="fromAccountId" id="tr-from">
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {formatMoney(a.current_balance, locale)}
                </option>
              ))}
          </FormSelect>
        </Field>
        <Field id="tr-to" label={t("transfers.to")} error={errors.toAccountId?.message}>
          <FormSelect control={control} name="toAccountId" id="tr-to" aria-invalid={!!errors.toAccountId}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {formatMoney(a.current_balance, locale)}
                </option>
              ))}
          </FormSelect>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="tr-amount" label={t("transfers.amount")} error={errors.amount?.message}>
          <MoneyInput id="tr-amount" autoFocus aria-invalid={!!errors.amount} {...register("amount")} />
        </Field>
        <Field id="tr-fee" label={t("transfers.fee")} error={errors.fee?.message} hint={t("transfers.feeHint")} optional>
          <MoneyInput id="tr-fee" aria-invalid={!!errors.fee} {...register("fee")} />
        </Field>
      </div>

      {insufficient && (
        <p role="status" className="rounded-lg bg-warning/15 px-3 py-2 text-xs text-foreground">
          {t("transfers.insufficient")}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="tr-date" label={t("transfers.date")} error={errors.date?.message}>
          <FormDate control={control} name="date" id="tr-date" />
        </Field>
        <Field id="tr-desc" label={t("transfers.description")} error={errors.description?.message} optional>
          <Input id="tr-desc" className="h-10" maxLength={200} {...register("description")} />
        </Field>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onDone}>
          {tc("actions.cancel")}
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          {pending ? tc("actions.saving") : t("transfers.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
