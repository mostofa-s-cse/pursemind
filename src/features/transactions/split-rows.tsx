"use client";

import { useEffect } from "react";
import { useFieldArray, useWatch, type Control, type FieldErrors, type UseFormRegister, type UseFormSetValue } from "react-hook-form";
import { useT } from "next-i18next/client";
import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/shared/form";
import { FormSelect } from "@/components/shared/form-controls";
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
  accounts: { id: string; name: string }[];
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
                    {label(c)}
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
                disabled={fields.length <= MIN_SPLIT_ROWS}
                aria-label={t("transactions.splitRemoveRow", { n: formatNumber(i + 1, i18n.language, 0) })}
                onClick={() => remove(i)}
              >
                <MinusIcon />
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
                  {a.name}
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
        disabled={fields.length >= MAX_SPLIT_ROWS}
        onClick={() => append({ categoryId: "", accountId: rows[rows.length - 1]?.accountId ?? "", amount: "" })}
      >
        <PlusIcon aria-hidden="true" />
        {t("transactions.splitAddRow")}
      </Button>
    </div>
  );
}
