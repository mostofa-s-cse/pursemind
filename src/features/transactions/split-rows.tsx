"use client";

import { useEffect } from "react";
import { useFieldArray, useWatch, type Control, type FieldErrors, type UseFormRegister, type UseFormSetValue } from "react-hook-form";
import { useT } from "next-i18next/client";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/shared/form";
import { FormSelect } from "@/components/shared/form-controls";
import { AccountOption, CategoryOption } from "@/components/shared/option-label";
import type { AccountOption as AccountOptionData } from "@/lib/data/accounts";
import { formatNumber } from "@/lib/money";
import type { Category } from "@/types/domain";
import type { TransactionFormInput, TransactionValues } from "./schemas";
import { formatPaisa, MAX_SPLIT_ROWS, MIN_SPLIT_ROWS, sumPaisa } from "./split-math";

const messageKey = (message: string | undefined, fallback: string) => (message?.startsWith("validation.") ? message : fallback);

export function SplitRows({
  control,
  register,
  setValue,
  errors,
  categories,
  accounts,
  label,
  validate,
}: {
  control: Control<TransactionFormInput, unknown, TransactionValues>;
  register: UseFormRegister<TransactionFormInput>;
  setValue: UseFormSetValue<TransactionFormInput>;
  errors: FieldErrors<TransactionFormInput>;
  categories: Category[];
  accounts: AccountOptionData[];
  label: (c: Category) => string;
  validate: boolean;
}) {
  const { t, i18n } = useT("finance");
  const { fields, append, remove } = useFieldArray({ control, name: "splits" });
  const rows = useWatch({ control, name: "splits" }) ?? [];
  const total = formatPaisa(sumPaisa(rows));

  useEffect(() => {
    setValue("amount", total, { shouldValidate: validate });
  }, [total, setValue, validate]);

  const groupError = errors.splits?.message ?? errors.splits?.root?.message;

  return (
    <div className="space-y-2" role="group" aria-label={t("transactions.splitByCategory")}>
      {fields.map((field, i) => {
        const rowError = errors.splits?.[i];
        const taken = new Set(rows.filter((_, j) => j !== i).map((r) => r?.categoryId));
        return (
          <div key={field.id} className="space-y-1">
            <div className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-2">
              <FormSelect
                control={control}
                name={`splits.${i}.categoryId`}
                aria-label={t("transactions.splitRowCategory", { n: formatNumber(i + 1, i18n.language, 0) })}
                aria-invalid={!!rowError?.categoryId}
              >
                <option value="" disabled>
                  {t("transactions.splitSelectCategory")}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id} disabled={taken.has(c.id)}>
                    <CategoryOption name={label(c)} icon={c.icon} color={c.color} />
                  </option>
                ))}
              </FormSelect>
              <MoneyInput
                aria-label={t("transactions.splitRowAmount", { n: formatNumber(i + 1, i18n.language, 0) })}
                aria-invalid={!!rowError?.amount}
                {...register(`splits.${i}.amount`)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
                disabled={fields.length <= MIN_SPLIT_ROWS}
                aria-label={t("transactions.splitRemoveRow", { n: formatNumber(i + 1, i18n.language, 0) })}
                onClick={() => remove(i)}
              >
                <Trash2Icon />
              </Button>
            </div>
            <FormSelect
              control={control}
              name={`splits.${i}.accountId`}
              aria-label={t("transactions.splitRowAccount", { n: formatNumber(i + 1, i18n.language, 0) })}
              aria-invalid={!!rowError?.accountId}
            >
              <option value="" disabled>
                {t("transactions.selectAccount")}
              </option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  <AccountOption name={a.name} icon={a.icon} color={a.color} provider={a.provider} />
                </option>
              ))}
            </FormSelect>
            {(rowError?.categoryId || rowError?.amount || rowError?.accountId) && (
              <p role="alert" className="text-xs text-destructive">
                {[
                  rowError.categoryId && t(messageKey(rowError.categoryId.message, "validation.categoryRequired")),
                  rowError.accountId && t(messageKey(rowError.accountId.message, "validation.accountRequired")),
                  rowError.amount && t(messageKey(rowError.amount.message, "validation.amountInvalid")),
                ].filter(Boolean).join(" ")}
              </p>
            )}
          </div>
        );
      })}
      {groupError && (
        <p role="alert" className="text-xs text-destructive">
          {t(messageKey(groupError, "validation.splitsMin"))}
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="border-[#0b7a5c]/35 bg-[#0b7a5c]/10 font-semibold text-[#0b7a5c] hover:bg-[#0b7a5c]/18 hover:text-[#0b7a5c] dark:border-[#3dd6a0]/35 dark:bg-[#3dd6a0]/12 dark:text-[#6fe3b9] dark:hover:bg-[#3dd6a0]/20 dark:hover:text-[#6fe3b9]"
        disabled={fields.length >= MAX_SPLIT_ROWS}
        onClick={() => append({ categoryId: "", accountId: rows[rows.length - 1]?.accountId ?? "", amount: "" })}
      >
        <PlusIcon aria-hidden="true" />
        {t("transactions.splitAddRow")}
      </Button>
    </div>
  );
}
