"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, PauseIcon, PencilIcon, PlayIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, MoneyInput, Segmented } from "@/components/shared/form";
import { today } from "@/lib/dates";
import type { Account, Category, RecurringTransaction } from "@/types/domain";
import { saveRecurring, setRecurringActive } from "./actions";
import { recurringSchema, type RecurringFormInput, type RecurringValues } from "./schemas";
import { FormSelect, FormDate } from "@/components/shared/form-controls";

export function RecurringFormButton({ accounts, categories, locale, rule }: { accounts: Account[]; categories: Category[]; locale: string; rule?: RecurringTransaction }) {
  const { t } = useT("finance");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={rule ? "ghost" : "default"} size={rule ? "icon-sm" : "lg"} onClick={() => setOpen(true)} aria-label={rule ? t("recurring.edit") : undefined}>
        {rule ? <PencilIcon /> : (<><PlusIcon aria-hidden="true" />{t("recurring.add")}</>)}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          {open && <RecurringForm accounts={accounts} categories={categories} locale={locale} rule={rule} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function RecurringForm({ accounts, categories, locale, rule, onDone }: { accounts: Account[]; categories: Category[]; locale: string; rule?: RecurringTransaction; onDone: () => void }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();
  const form = useForm<RecurringFormInput, unknown, RecurringValues>({
    resolver: zodResolver(recurringSchema),
    defaultValues: {
      type: (rule?.type as "income" | "expense") ?? "expense",
      accountId: rule?.account_id ?? accounts[0]?.id ?? "",
      categoryId: rule?.category_id ?? "",
      amount: rule ? String(rule.amount) : "",
      description: rule?.description ?? "",
      frequency: (rule?.frequency as RecurringFormInput["frequency"]) ?? "monthly",
      startDate: rule?.start_date ?? today(),
      endDate: rule?.end_date ?? "",
      remindDaysBefore: rule?.remind_days_before ?? 2,
    },
  });
  const { register, control, watch, setValue, setError, getValues, handleSubmit, formState: { errors } } = form;
  const type = watch("type");
  const cats = categories.filter((c) => c.kind === type);

  const submit = () =>
    startTransition(async () => {
      const res = await guard(() => saveRecurring(rule?.id ?? null, getValues()));
      if (res.ok) {
        toast.success(tc("state.saved"));
        onDone();
      } else if (res.fieldErrors) {
        for (const [f, m] of Object.entries(res.fieldErrors)) setError(f as keyof RecurringFormInput, { message: m });
      } else toast.error(tc(res.error));
    });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{rule ? t("recurring.edit") : t("recurring.add")}</DialogTitle>
        <DialogDescription>{t("recurring.formHint")}</DialogDescription>
      </DialogHeader>
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <Segmented
            label={t("transactions.type")}
            value={field.value}
            onChange={(v) => { field.onChange(v); setValue("categoryId", ""); }}
            options={[{ value: "expense", label: tc("kind.expense") }, { value: "income", label: tc("kind.income") }]}
          />
        )}
      />
      <Field id="rc-desc" label={t("transactions.description")} error={errors.description?.message}>
        <Input id="rc-desc" className="h-10" autoFocus maxLength={120} placeholder={t("recurring.descPlaceholder")} {...register("description")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="rc-amount" label={t("transactions.amount")} error={errors.amount?.message}>
          <MoneyInput id="rc-amount" aria-invalid={!!errors.amount} {...register("amount")} />
        </Field>
        <Field id="rc-freq" label={t("recurring.frequency")}>
          <FormSelect control={control} name="frequency" id="rc-freq">
              {(["daily", "weekly", "monthly", "yearly"] as const).map((f) => (<option key={f} value={f}>{t(`recurring.freq.${f}`)}</option>))}
          </FormSelect>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="rc-account" label={t("transactions.account")} error={errors.accountId?.message}>
          <FormSelect control={control} name="accountId" id="rc-account">
              {accounts.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
          </FormSelect>
        </Field>
        <Field id="rc-cat" label={t("transactions.category")} optional>
          <FormSelect control={control} name="categoryId" id="rc-cat">
              <option value="">{t("transactions.noCategory")}</option>
              {cats.map((c) => (<option key={c.id} value={c.id}>{locale === "bn" && c.name_bn ? c.name_bn : c.name}</option>))}
          </FormSelect>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="rc-start" label={t("recurring.startDate")} error={errors.startDate?.message}>
          <FormDate control={control} name="startDate" id="rc-start" disabled={!!rule} />
        </Field>
        <Field id="rc-end" label={t("recurring.endDate")} error={errors.endDate?.message} optional>
          <FormDate control={control} name="endDate" id="rc-end" clearable />
        </Field>
        <Field id="rc-remind" label={t("recurring.remind")} hint={t("recurring.remindHint")}>
          <Input id="rc-remind" type="number" min={0} max={30} className="num h-10" {...register("remindDaysBefore")} />
        </Field>
      </div>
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

export function ToggleActiveButton({ id, active }: { id: string; active: boolean }) {
  const { t } = useT("finance");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      disabled={pending}
      aria-label={active ? t("recurring.pause") : t("recurring.resume")}
      onClick={() => startTransition(async () => { const r = await guard(() => setRecurringActive(id, !active)); if (r.ok) router.refresh(); else toast.error(t(r.error)); })}
    >
      {active ? <PauseIcon /> : <PlayIcon />}
    </Button>
  );
}
