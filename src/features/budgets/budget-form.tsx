"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { CopyIcon, Loader2Icon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, MoneyInput } from "@/components/shared/form";
import type { Category } from "@/types/domain";
import { copyBudgets, saveBudget } from "./actions";
import { budgetSchema, type BudgetFormInput, type BudgetValues } from "./schemas";
import { FormSelect } from "@/components/shared/form-controls";

export function BudgetFormButton({
  categories,
  month,
  locale,
  editing,
  children,
  variant = "default",
}: {
  categories: Category[];
  month: string;
  locale: string;
  editing?: { categoryId: string; amount: number };
  children?: React.ReactNode;
  variant?: "default" | "outline" | "ghost";
}) {
  const { t } = useT("finance");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size="lg" onClick={() => setOpen(true)}>
        {children ?? (
          <>
            <PlusIcon aria-hidden="true" />
            {t("budgets.add")}
          </>
        )}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          {open && <BudgetForm categories={categories} month={month} locale={locale} editing={editing} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function BudgetForm({
  categories,
  month,
  locale,
  editing,
  onDone,
}: {
  categories: Category[];
  month: string;
  locale: string;
  editing?: { categoryId: string; amount: number };
  onDone: () => void;
}) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();
  const expense = categories.filter((c) => c.kind === "expense");

  const form = useForm<BudgetFormInput, unknown, BudgetValues>({
    resolver: zodResolver(budgetSchema),
    defaultValues: { categoryId: editing?.categoryId ?? "", month, amount: editing ? String(editing.amount) : "" },
  });
  const { register, control, setError, getValues, handleSubmit, formState: { errors } } = form;

  const submit = () =>
    startTransition(async () => {
      const res = await guard(() => saveBudget(getValues()));
      if (res.ok) {
        toast.success(tc("state.saved"));
        onDone();
      } else if (res.fieldErrors) {
        for (const [f, message] of Object.entries(res.fieldErrors)) setError(f as keyof BudgetFormInput, { message });
      } else toast.error(tc(res.error));
    });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{editing ? t("budgets.edit") : t("budgets.add")}</DialogTitle>
        <DialogDescription>{t("budgets.formHint")}</DialogDescription>
      </DialogHeader>
      <Field id="bd-category" label={t("transactions.category")} error={errors.categoryId?.message}>
        <FormSelect control={control} name="categoryId" id="bd-category" disabled={!!editing} aria-invalid={!!errors.categoryId}>
            <option value="" disabled>
              {t("budgets.selectCategory")}
            </option>
            {expense.map((c) => (
              <option key={c.id} value={c.id}>
                {locale === "bn" && c.name_bn ? c.name_bn : c.name}
              </option>
            ))}
        </FormSelect>
      </Field>
      <Field id="bd-amount" label={t("budgets.amount")} error={errors.amount?.message}>
        <MoneyInput id="bd-amount" autoFocus aria-invalid={!!errors.amount} {...register("amount")} />
      </Field>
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

export function CopyBudgetsButton({ fromMonth, toMonth }: { fromMonth: string; toMonth: string }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      size="lg"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await guard(() => copyBudgets(fromMonth, toMonth));
          if (res.ok) toast.success(res.data?.copied ? t("budgets.copied", { count: res.data.copied }) : t("budgets.nothingToCopy"));
          else toast.error(tc(res.error));
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      {t("budgets.copyLast")}
    </Button>
  );
}
