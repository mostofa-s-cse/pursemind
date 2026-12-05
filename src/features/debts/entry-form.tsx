"use client";

import { useMemo, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, MoneyInput } from "@/components/shared/form";
import { FormDate, FormSelect } from "@/components/shared/form-controls";
import { Amount } from "@/components/shared/amount";
import { guard } from "@/lib/net/guard";
import { today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { useAccountOptions } from "@/features/accounts/use-account-options";
import { recordPersonPayment, saveDebt } from "./actions";
import { personKey, type LedgerKind } from "./people";
import { entrySchema, type EntryFormInput, type EntryValues } from "./schemas";

/** What the form needs to know about a saved person: enough to suggest the name and to know which repayments make sense. */
export type PersonOption = { key: string; name: string; balance: number; openLent: number; openBorrowed: number };

const KINDS: LedgerKind[] = ["gave", "took", "recv", "paid"];

export function EntryButton({
  people,
  personName = "",
  kind = "gave",
  label,
  variant = "default",
  size = "lg",
  className,
}: {
  people: PersonOption[];
  personName?: string;
  kind?: LedgerKind;
  label?: string;
  variant?: "default" | "outline";
  size?: "lg" | "sm";
  className?: string;
}) {
  const { t } = useT("finance");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} className={className} onClick={() => setOpen(true)}>
        {!label && <PlusIcon aria-hidden="true" />}
        {label ?? t("debts.add")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          {open && <EntryForm people={people} personName={personName} kind={kind} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function EntryForm({ people, personName, kind, onDone }: { people: PersonOption[]; personName: string; kind: LedgerKind; onDone: () => void }) {
  const { t, i18n } = useT("finance");
  const { t: tc } = useT("common");
  const accounts = useAccountOptions() ?? [];
  const [pending, startTransition] = useTransition();
  const form = useForm<EntryFormInput, unknown, EntryValues>({
    resolver: zodResolver(entrySchema),
    defaultValues: { personName, kind, amount: "", date: today(), dueDate: "", notes: "", accountId: "" },
  });
  const { register, control, setError, setValue, getValues, handleSubmit, formState: { errors } } = form;
  const name = useWatch({ control, name: "personName" }) ?? "";
  const chosen = useWatch({ control, name: "kind" });

  const existing = useMemo(() => people.find((p) => p.key === personKey(name)), [people, name]);
  const suggestions = useMemo(() => {
    const q = personKey(name);
    return q ? people.filter((p) => p.key.includes(q) && p.key !== q).slice(0, 5) : [];
  }, [people, name]);
  // A repayment only makes sense for someone who has an open loan of that kind.
  const allowed = (k: LedgerKind) => (k === "recv" ? (existing?.openLent ?? 0) > 0 : k === "paid" ? (existing?.openBorrowed ?? 0) > 0 : true);
  const effective = allowed(chosen) ? chosen : "gave";
  const isLoan = effective === "gave" || effective === "took";

  const submit = () =>
    startTransition(async () => {
      const v = getValues();
      const res = await guard(() =>
        isLoan
          ? saveDebt(null, { personName: v.personName, direction: effective === "gave" ? "lent" : "borrowed", principal: v.amount, dueDate: v.dueDate, notes: v.notes, accountId: v.accountId })
          : recordPersonPayment({ personName: v.personName, kind: effective, amount: v.amount, accountId: v.accountId, date: v.date }),
      );
      if (res.ok) {
        toast.success(tc("state.saved"));
        onDone();
      } else if (res.fieldErrors) {
        for (const [f, m] of Object.entries(res.fieldErrors)) setError(f === "principal" ? "amount" : (f as keyof EntryFormInput), { message: m });
      } else toast.error(tc(res.error));
    });

  const state = existing
    ? existing.balance === 0
      ? t("debts.stateSettled")
      : existing.balance > 0
        ? `${t("debts.owesYou")} `
        : `${t("debts.youOwe")} `
    : "";

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{existing ? t("debts.addTo", { name: existing.name }) : t("debts.add")}</DialogTitle>
        <DialogDescription>{t("debts.formHint")}</DialogDescription>
      </DialogHeader>

      <div className="space-y-2">
        <Field id="entry-person" label={t("debts.person")} error={errors.personName?.message}>
          <Input id="entry-person" className="h-10" autoFocus={!personName} autoComplete="off" maxLength={80} placeholder={t("debts.personPlaceholder")} {...register("personName")} />
        </Field>
        {suggestions.length > 0 && (
          <ul className="overflow-hidden rounded-xl border" aria-label={t("debts.person")}>
            {suggestions.map((p) => (
              <li key={p.key} className="border-t first:border-t-0">
                <button
                  type="button"
                  onClick={() => setValue("personName", p.name, { shouldValidate: true })}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-start text-sm hover:bg-muted/60 focus-visible:bg-muted/60"
                >
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {p.balance === 0 ? t("debts.stateSettled") : `${p.balance > 0 ? t("debts.owesYou") : t("debts.youOwe")} `}
                    {p.balance !== 0 && <Amount value={Math.abs(p.balance)} locale={i18n.language} hideIcon className="text-xs font-semibold text-foreground" />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className={cn("rounded-lg px-3 py-2 text-sm", existing ? "bg-income/12 text-income" : "bg-muted text-muted-foreground")} aria-live="polite">
          {existing ? (
            <>
              {t("debts.joinHint", { name: existing.name })} · {state}
              {existing.balance !== 0 && <Amount value={Math.abs(existing.balance)} locale={i18n.language} hideIcon className="text-sm font-semibold" />}
            </>
          ) : name.trim() ? (
            t("debts.newPersonHint", { name: name.trim() })
          ) : (
            t("debts.pickPerson")
          )}
        </p>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">{t("debts.whatHappened")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              disabled={!allowed(k)}
              aria-pressed={effective === k}
              onClick={() => setValue("kind", k)}
              className={cn(
                "rounded-xl border px-3 py-2 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                effective === k ? "border-primary bg-primary/10 font-semibold" : "hover:bg-muted/60",
              )}
            >
              {t(`debts.kind.${k}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="entry-amount" label={t("debts.amount")} error={errors.amount?.message}>
          <MoneyInput id="entry-amount" autoFocus={!!personName} aria-invalid={!!errors.amount} {...register("amount")} />
        </Field>
        {isLoan ? (
          <Field id="entry-due" label={t("debts.dueDate")} optional>
            <FormDate control={control} name="dueDate" id="entry-due" clearable />
          </Field>
        ) : (
          <Field id="entry-date" label={t("transactions.date")} error={errors.date?.message}>
            <FormDate control={control} name="date" id="entry-date" />
          </Field>
        )}
      </div>

      <Field
        id="entry-account"
        label={isLoan ? t(effective === "took" ? "debts.accountInto" : "debts.accountFrom") : t("debts.account")}
        hint={isLoan ? t("debts.accountNewHint") : t("debts.accountHint")}
        optional
      >
        <FormSelect control={control} name="accountId" id="entry-account">
          <option value="">{t("debts.noAccount")}</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </FormSelect>
      </Field>

      {isLoan && (
        <Field id="entry-notes" label={t("transactions.notes")} optional>
          <Textarea id="entry-notes" rows={2} maxLength={500} {...register("notes")} />
        </Field>
      )}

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
