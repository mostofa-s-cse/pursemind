"use client";

import { guard } from "@/lib/net/guard";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, MoneyInput } from "@/components/shared/form";
import { Icon } from "@/components/icon";
import { today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { SavingsGoal } from "@/types/domain";
import { addContribution, saveGoal } from "./actions";
import { FormDate } from "@/components/shared/form-controls";
import {
  contributionSchema, goalSchema, GOAL_COLORS, GOAL_ICONS,
  type ContributionFormInput, type ContributionValues, type GoalFormInput, type GoalValues,
} from "./schemas";

export function GoalFormButton({ goal, children, variant = "default" }: { goal?: SavingsGoal; children?: React.ReactNode; variant?: "default" | "ghost" | "outline" }) {
  const { t } = useT("finance");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size={variant === "ghost" ? "icon-sm" : "lg"} onClick={() => setOpen(true)}>
        {children ?? (
          <>
            <PlusIcon aria-hidden="true" />
            {t("goals.add")}
          </>
        )}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          {open && <GoalForm goal={goal} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function GoalForm({ goal, onDone }: { goal?: SavingsGoal; onDone: () => void }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();
  const form = useForm<GoalFormInput, unknown, GoalValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      name: goal?.name ?? "",
      targetAmount: goal ? String(goal.target_amount) : "",
      targetDate: goal?.target_date ?? "",
      color: goal?.color ?? GOAL_COLORS[0],
      icon: goal?.icon ?? "target",
    },
  });
  const { register, control, watch, setValue, setError, getValues, handleSubmit, formState: { errors } } = form;
  const color = watch("color");
  const icon = watch("icon");

  const submit = () =>
    startTransition(async () => {
      const res = await guard(() => saveGoal(goal?.id ?? null, getValues()));
      if (res.ok) {
        toast.success(tc("state.saved"));
        onDone();
      } else if (res.fieldErrors) {
        for (const [f, message] of Object.entries(res.fieldErrors)) setError(f as keyof GoalFormInput, { message });
      } else toast.error(tc(res.error));
    });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{goal ? t("goals.edit") : t("goals.add")}</DialogTitle>
        <DialogDescription>{t("goals.formHint")}</DialogDescription>
      </DialogHeader>
      <Field id="goal-name" label={t("goals.name")} error={errors.name?.message}>
        <Input id="goal-name" className="h-10" autoFocus maxLength={80} placeholder={t("goals.namePlaceholder")} {...register("name")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="goal-target" label={t("goals.target")} error={errors.targetAmount?.message}>
          <MoneyInput id="goal-target" aria-invalid={!!errors.targetAmount} {...register("targetAmount")} />
        </Field>
        <Field id="goal-date" label={t("goals.targetDate")} error={errors.targetDate?.message} optional>
          <FormDate control={control} name="targetDate" id="goal-date" min={today()} clearable />
        </Field>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("goals.icon")}</legend>
        <div className="flex flex-wrap gap-2">
          {GOAL_ICONS.map((i) => (
            <button
              key={i}
              type="button"
              aria-label={i}
              aria-pressed={icon === i}
              onClick={() => setValue("icon", i)}
              className={cn("grid size-10 place-items-center rounded-xl border transition-colors", icon === i ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted")}
            >
              <Icon name={i} className="size-5" />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("accounts.color")}</legend>
        <div className="flex flex-wrap gap-2">
          {GOAL_COLORS.map((c) => (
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
        <Button type="button" variant="outline" size="lg" onClick={onDone}>{tc("actions.cancel")}</Button>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          {pending ? tc("actions.saving") : tc("actions.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ContributionButton({ goalId, goalName, kind, max }: { goalId: string; goalName: string; kind: "deposit" | "withdraw"; max?: number }) {
  const { t } = useT("finance");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={kind === "deposit" ? "default" : "outline"} size="lg" className="flex-1" onClick={() => setOpen(true)} disabled={kind === "withdraw" && !max}>
        {kind === "deposit" ? <PlusIcon aria-hidden="true" /> : <MinusIcon aria-hidden="true" />}
        {t(`goals.${kind}`)}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          {open && <ContributionForm goalId={goalId} goalName={goalName} kind={kind} onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ContributionForm({ goalId, goalName, kind, onDone }: { goalId: string; goalName: string; kind: "deposit" | "withdraw"; onDone: () => void }) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();
  const form = useForm<ContributionFormInput, unknown, ContributionValues>({
    resolver: zodResolver(contributionSchema),
    defaultValues: { goalId, kind, amount: "", date: today(), note: "" },
  });
  const { register, control, setError, getValues, handleSubmit, formState: { errors } } = form;

  const submit = () =>
    startTransition(async () => {
      const res = await guard(() => addContribution(getValues()));
      if (res.ok) {
        toast.success(tc("state.saved"));
        onDone();
      } else if (res.fieldErrors) {
        for (const [f, message] of Object.entries(res.fieldErrors)) setError(f as keyof ContributionFormInput, { message });
      } else toast.error(tc(res.error));
    });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{t(`goals.${kind}Title`, { name: goalName })}</DialogTitle>
        <DialogDescription>{t("goals.earmarkHint")}</DialogDescription>
      </DialogHeader>
      <Field id="gc-amount" label={t("goals.amount")} error={errors.amount?.message}>
        <MoneyInput id="gc-amount" autoFocus aria-invalid={!!errors.amount} {...register("amount")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="gc-date" label={t("transactions.date")} error={errors.date?.message}>
          <FormDate control={control} name="date" id="gc-date" />
        </Field>
        <Field id="gc-note" label={t("goals.note")} optional>
          <Input id="gc-note" className="h-10" maxLength={200} {...register("note")} />
        </Field>
      </div>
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
