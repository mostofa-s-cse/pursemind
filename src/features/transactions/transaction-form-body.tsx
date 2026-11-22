"use client";

import { guard, isNetworkError } from "@/lib/net/guard";
import { useRef, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import { Loader2Icon, PaperclipIcon, SparklesIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, MoneyInput, Segmented } from "@/components/shared/form";
import { RECEIPT_TYPES, receiptProblem } from "@/lib/receipt";
import type { Category, Transaction } from "@/types/domain";
import { saveTransaction } from "./actions";
import { SplitRows } from "./split-rows";
import { collapseSplits, seedSplits } from "./split-math";
import { transactionSchema, type TransactionFormInput, type TransactionValues } from "./schemas";
import { AppSelect } from "@/components/shared/app-select";
import { FormSelect, FormDate } from "@/components/shared/form-controls";
import { AccountOption, CategoryOption } from "@/components/shared/option-label";
import type { AccountOption as AccountOptionData } from "@/lib/data/accounts";

/**
 * The add/edit transaction form. It lives in its own file so the page does not download the form libraries (react-hook-form,
 * zod, the date picker) until the dialog is about to be used: TransactionFormProvider loads this on idle or on first open.
 */
export function TransactionForm({
  editing,
  initial,
  accounts,
  categories,
  locale,
  userId,
  onDone,
}: {
  editing: Transaction | null;
  initial: TransactionFormInput;
  accounts: AccountOptionData[];
  categories: Category[];
  locale: string;
  userId: string;
  onDone: () => void;
}) {
  const { t } = useT("finance");
  const { t: tc } = useT("common");
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [split, setSplit] = useState(!!initial.splits?.length);
  const splitRef = useRef(split);
  const validator = zodResolver(transactionSchema);

  const form = useForm<TransactionFormInput, unknown, TransactionValues>({
    resolver: (values, context, options) => validator(splitRef.current ? values : { ...values, splits: undefined }, context, options),
    defaultValues: initial,
  });
  const { register, control, watch, setValue, setError, getValues, handleSubmit, formState } = form;
  const { errors } = formState;

  const type = watch("type");
  const receiptPath = watch("receiptPath");
  const kind = type === "income" ? "income" : "expense";
  const visibleCategories = categories.filter((c) => c.kind === kind);

  // Include archived accounts only when editing a row that already uses one.
  const accountOptions = accounts;

  const changeSplit = (on: boolean) => {
    if (on === splitRef.current) return;
    splitRef.current = on;
    setSplit(on);
    if (on) {
      setValue("splits", seedSplits(getValues("categoryId") ?? "", getValues("amount") ?? "", getValues("accountId") ?? ""));
      return;
    }
    const single = collapseSplits(getValues("splits") ?? []);
    setValue("categoryId", single.categoryId);
    setValue("amount", single.amount);
    if (single.accountId) setValue("accountId", single.accountId);
    setValue("splits", undefined);
  };

  const label = (c: Category) => (locale === "bn" && c.name_bn ? c.name_bn : c.name);

  const onReceipt = async (file: File | undefined) => {
    if (!file) return;
    // Warn before uploading anything: too big or the wrong kind of file.
    const problem = receiptProblem(file);
    if (problem) {
      const message = problem.code === "size" ? t("transactions.receiptTooLarge", { size: problem.mb }) : t("transactions.receiptBadType");
      setReceiptError(message);
      toast.error(message);
      return;
    }
    setReceiptError(null);
    setUploading(true);
    // The browser client (about 60 KB) is only needed for this upload, so it is loaded here, not with the page.
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("receipts").upload(path, file, { contentType: file.type });
    setUploading(false);
    if (error) {
      toast.error(tc("errors.generic"));
      return;
    }
    setValue("receiptPath", path, { shouldDirty: true });
    setScanFile(file.type.startsWith("image/") ? file : null);
  };

  const scanReceipt = async () => {
    if (!scanFile) return;
    setScanning(true);
    try {
      const body = new FormData();
      body.append("file", scanFile);
      const res = await fetch("/api/ai/receipt", { method: "POST", body });
      const data = await res.json();
      if (!res.ok || !data.isReceipt) {
        toast.error(t(res.status === 503 ? "transactions.scanUnavailable" : "transactions.scanFailed"));
        return;
      }
      if (data.total && !split) setValue("amount", String(data.total), { shouldValidate: true });
      if (data.date) setValue("date", data.date, { shouldValidate: true });
      if (data.merchant && !getValues("description")) setValue("description", data.merchant);
      const match = categories.find((c) => c.kind === "expense" && c.name === data.suggestedCategory);
      if (match && !split) {
        setValue("type", "expense");
        setValue("categoryId", match.id);
      }
      toast.success(t("transactions.scanDone"));
    } catch (error) {
      toast.error(isNetworkError(error) ? t("common:errors.offline") : t("transactions.scanFailed"));
    } finally {
      setScanning(false);
    }
  };

  const submit = () =>
    startTransition(async () => {
      const res = await guard(() => saveTransaction(editing?.id ?? null, { ...getValues(), splits: splitRef.current ? getValues("splits") : undefined }));
      if (res.ok) {
        toast.success(tc("state.saved"));
        onDone();
        return;
      }
      if (res.fieldErrors) {
        for (const [field, message] of Object.entries(res.fieldErrors)) {
          setError(field as keyof TransactionFormInput, { message });
        }
      } else {
        toast.error(tc(res.error));
      }
    });

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{editing ? t("transactions.edit") : t("transactions.add")}</DialogTitle>
        <DialogDescription>{t("transactions.formHint")}</DialogDescription>
      </DialogHeader>

      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <Segmented
            label={t("transactions.type")}
            value={field.value}
            onChange={(v) => {
              field.onChange(v);
              if (v !== "expense") changeSplit(false);
              setValue("categoryId", "");
            }}
            options={[
              { value: "expense", label: tc("kind.expense") },
              { value: "income", label: tc("kind.income") },
              { value: "adjustment", label: tc("kind.adjustment") },
            ]}
          />
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="tx-amount" label={split ? t("transactions.splitTotal") : t("transactions.amount")} error={errors.amount?.message}>
          <MoneyInput id="tx-amount" aria-invalid={!!errors.amount} readOnly={split} autoFocus={!split} {...register("amount")} />
        </Field>
        <Field id="tx-date" label={t("transactions.date")} error={errors.date?.message}>
          <FormDate control={control} name="date" id="tx-date" />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {split ? null : (
          <Field id="tx-account" label={t("transactions.account")} error={errors.accountId?.message}>
            <FormSelect control={control} name="accountId" id="tx-account" aria-invalid={!!errors.accountId}>
                <option value="" disabled>
                  {t("transactions.selectAccount")}
                </option>
                {accountOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    <AccountOption name={a.name} icon={a.icon} color={a.color} provider={a.provider} />
                  </option>
                ))}
            </FormSelect>
          </Field>
        )}

        {type === "adjustment" ? (
          <Field id="tx-direction" label={t("transactions.direction")}>
            <Controller
              control={control}
              name="isOutflow"
              render={({ field }) => (
                <AppSelect
                  id="tx-direction"
                  value={field.value ? "out" : "in"}
                  onValueChange={(v) => field.onChange(v === "out")}
                >
                  <option value="in">{t("transactions.adjustIn")}</option>
                  <option value="out">{t("transactions.adjustOut")}</option>
                </AppSelect>
              )}
            />
          </Field>
        ) : split ? null : (
          <Field id="tx-category" label={t("transactions.category")} error={errors.categoryId?.message} optional>
            <FormSelect control={control} name="categoryId" id="tx-category">
                <option value="">{t("transactions.noCategory")}</option>
                {visibleCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    <CategoryOption name={label(c)} icon={c.icon} color={c.color} />
                  </option>
                ))}
            </FormSelect>
          </Field>
        )}
      </div>

      {type === "expense" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
            <Label htmlFor="tx-split">{t("transactions.splitByCategory")}</Label>
            <Switch id="tx-split" checked={split} onCheckedChange={changeSplit} />
          </div>
          {split && (
            <SplitRows
              control={control}
              register={register}
              setValue={setValue}
              errors={errors}
              categories={visibleCategories}
              accounts={accountOptions}
              label={label}
              validate={formState.isSubmitted}
            />
          )}
        </div>
      )}

      <Field id="tx-description" label={t("transactions.description")} error={errors.description?.message} optional>
        <Input id="tx-description" className="h-10" maxLength={200} {...register("description")} />
      </Field>

      <Field id="tx-notes" label={t("transactions.notes")} error={errors.notes?.message} optional>
        <Textarea id="tx-notes" rows={2} maxLength={1000} {...register("notes")} />
      </Field>

      <div className="space-y-1.5">
        <p className="text-sm font-medium">
          {t("transactions.receipt")} <span className="text-xs font-normal text-muted-foreground">({tc("state.optional")})</span>
        </p>
        {receiptPath ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <PaperclipIcon className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t("transactions.receiptAttached")}</span>
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {scanFile && (
                <Button type="button" variant="outline" size="sm" disabled={scanning} onClick={scanReceipt}>
                  {scanning ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <SparklesIcon aria-hidden="true" />}
                  {t("transactions.scan")}
                </Button>
              )}
              <Button type="button" variant="ghost" size="icon-sm" aria-label={tc("actions.delete")} onClick={() => { setValue("receiptPath", "", { shouldDirty: true }); setScanFile(null); }}>
                <XIcon />
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* A real button that opens the picker: works in every browser, unlike clicking a visually hidden input. */}
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInput.current?.click()}
              aria-describedby={receiptError ? "tx-receipt-error" : undefined}
              className="flex h-10 w-full items-center gap-2 rounded-lg border border-dashed px-3 text-start text-sm text-muted-foreground transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60"
            >
              {uploading ? <Loader2Icon className="size-4 animate-spin" aria-hidden="true" /> : <PaperclipIcon className="size-4" aria-hidden="true" />}
              {uploading ? tc("state.loading") : t("transactions.uploadReceipt")}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept={RECEIPT_TYPES.join(",")}
              hidden
              tabIndex={-1}
              onChange={(e) => {
                const input = e.currentTarget;
                void onReceipt(input.files?.[0]).finally(() => {
                  input.value = ""; // so choosing the same file again still fires a change
                });
              }}
            />
            {receiptError && (
              <p id="tx-receipt-error" role="alert" className="text-xs text-destructive">
                {receiptError}
              </p>
            )}
          </>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" size="lg" onClick={onDone}>
          {tc("actions.cancel")}
        </Button>
        <Button type="submit" size="lg" disabled={pending || uploading}>
          {pending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          {pending ? tc("actions.saving") : tc("actions.save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
