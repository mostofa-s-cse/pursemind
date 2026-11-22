"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { HandCoinsIcon, Loader2Icon, PencilIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, MoneyInput } from "@/components/shared/form";
import { today } from "@/lib/dates";
import type { Debt } from "@/types/domain";
import { useAccountOptions } from "@/features/accounts/use-account-options";
import { recordPayment, saveDebt } from "./actions";
import { debtSchema, paymentSchema, type DebtFormInput, type DebtValues, type PaymentFormInput, type PaymentValues } from "./schemas";
import { FormSelect, FormDate } from "@/components/shared/form-controls";

export function DebtFormButton({ debt, edit }: { debt?: Debt; edit?: boolean }) {
  const { t } = useT("finance");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={edit ? "ghost" : "default"} size={edit ? "icon-sm" : "lg"} onClick={() => setOpen(true)} aria-label={edit ? t("debts.edit") : undefined}>
        {edit ? <PencilIcon /> : (<><PlusIcon aria-hidden="true" />{t("debts.add")}</>)}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          {open && <DebtForm debt={debt} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function DebtForm({ debt, onDone }: { debt?: Debt; onDone: () => void }) {
  const { t } = useT("finance");
  const accounts = useAccountOptions(!debt) ?? []; // fetched when the dialog opens; editing has no account field
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();
  const form = useForm<DebtFormInput, unknown, DebtValues>({
    resolver: zodResolver(debtSchema),
    defaultValues: {
      personName: debt?.person_name ?? "",
      direction: (debt?.direction as "lent" | "borrowed") ?? "lent",
      principal: debt ? String(debt.principal) : "",
      dueDate: debt?.due_date ?? "",
      notes: debt?.notes ?? "",
      accountId: "",
    },
  });
  const { register, control, setError, getValues, handleSubmit, formState: { errors } } = form;
  const direction = useWatch({ control, name: "direction" });

  const submit = () =>
    startTransition(async () => {
      const res = await guard(() => saveDebt(debt?.id ?? null, getValues()));
      if (res.ok) {
        toast.success(tc("state.saved"));
        onDone();
      } else if (res.fieldErrors) {
        for (const [f, m] of Object.entries(res.fieldErrors)) setError(f as keyof DebtFormInput, { message: m });
      } else toast.error(tc(res.error));
    });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{debt ? t("debts.edit") : t("debts.add")}</DialogTitle>
        <DialogDescription>{t("debts.formHint")}</DialogDescription>
      </DialogHeader>
      <Field id="debt-dir" label={t("debts.direction")}>
        <FormSelect control={control} name="direction" id="debt-dir">
            <option value="lent">{t("debts.lent")}</option>
            <option value="borrowed">{t("debts.borrowed")}</option>
        </FormSelect>
      </Field>
      <Field id="debt-person" label={t("debts.person")} error={errors.personName?.message}>
        <Input id="debt-person" className="h-10" autoFocus maxLength={80} {...register("personName")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="debt-amount" label={t("debts.amount")} error={errors.principal?.message}>
          <MoneyInput id="debt-amount" aria-invalid={!!errors.principal} {...register("principal")} />
        </Field>
        <Field id="debt-due" label={t("debts.dueDate")} optional>
          <FormDate control={control} name="dueDate" id="debt-due" clearable />
        </Field>
      </div>
      {!debt && (
        <Field id="debt-account" label={t(direction === "borrowed" ? "debts.accountInto" : "debts.accountFrom")} hint={t("debts.accountNewHint")} optional>
          <FormSelect control={control} name="accountId" id="debt-account">
            <option value="">{t("debts.noAccount")}</option>
            {accounts.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
          </FormSelect>
        </Field>
      )}
      <Field id="debt-notes" label={t("transactions.notes")} optional>
        <Textarea id="debt-notes" rows={2} maxLength={500} {...register("notes")} />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onDone}>{tc("actions.cancel")}</Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          {pending ? tc("actions.saving") : tc("actions.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function PaymentButton({ debt }: { debt: Debt }) {
  const { t } = useT("finance");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        size="lg"
        className="w-full border-[#0b7a5c]/35 bg-[#0b7a5c]/10 font-semibold text-[#0b7a5c] hover:bg-[#0b7a5c]/18 hover:text-[#0b7a5c] dark:border-[#3dd6a0]/35 dark:bg-[#3dd6a0]/12 dark:text-[#6fe3b9] dark:hover:bg-[#3dd6a0]/20 dark:hover:text-[#6fe3b9]"
        onClick={() => setOpen(true)}
      >
        <HandCoinsIcon aria-hidden="true" />
        {t("debts.recordPayment")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          {open && <PaymentForm debt={debt} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function PaymentForm({ debt, onDone }: { debt: Debt; onDone: () => void }) {
  const { t } = useT("finance");
  const accounts = useAccountOptions() ?? []; // fetched when the dialog opens
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();
  const form = useForm<PaymentFormInput, unknown, PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { debtId: debt.id, amount: "", accountId: "", date: today() },
  });
  const { register, control, setError, getValues, handleSubmit, formState: { errors } } = form;

  const submit = () =>
    startTransition(async () => {
      const res = await guard(() => recordPayment(getValues()));
      if (res.ok) {
        toast.success(tc("state.saved"));
        onDone();
      } else if (res.fieldErrors) {
        for (const [f, m] of Object.entries(res.fieldErrors)) setError(f as keyof PaymentFormInput, { message: m });
      } else toast.error(tc(res.error));
    });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{t("debts.recordPayment")}: {debt.person_name}</DialogTitle>
        <DialogDescription>{t(debt.direction === "lent" ? "debts.paymentHintLent" : "debts.paymentHintBorrowed")}</DialogDescription>
      </DialogHeader>
      <Field id="pay-amount" label={t("debts.amount")} error={errors.amount?.message}>
        <MoneyInput id="pay-amount" autoFocus aria-invalid={!!errors.amount} {...register("amount")} />
      </Field>
      <Field id="pay-account" label={t("debts.account")} hint={t("debts.accountHint")} optional>
        <FormSelect control={control} name="accountId" id="pay-account">
            <option value="">{t("debts.noAccount")}</option>
            {accounts.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
        </FormSelect>
      </Field>
      <Field id="pay-date" label={t("transactions.date")} error={errors.date?.message}>
        <FormDate control={control} name="date" id="pay-date" />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onDone}>{tc("actions.cancel")}</Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          {pending ? tc("actions.saving") : tc("actions.confirm")}
        </Button>
      </DialogFooter>
    </form>
  );
}
