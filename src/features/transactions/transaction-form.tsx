"use client";

import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Loader2Icon } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { Category, Transaction } from "@/types/domain";
import { today } from "@/lib/dates";
import type { TransactionFormInput } from "./schemas";

const loadBody = () => import("./transaction-form-body").then((m) => m.TransactionForm);
// Loaded when the dialog is first needed, and fetched on idle after the page so that first open is not slow.
const TransactionForm = dynamic(loadBody, {
  ssr: false,
  loading: () => (
    <div className="grid h-64 place-items-center" role="status" aria-busy="true">
      <Loader2Icon className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
    </div>
  ),
});

type Defaults = Partial<Pick<TransactionFormInput, "type" | "accountId" | "categoryId" | "date" | "description">>;

type Ctx = {
  openCreate: (defaults?: Defaults) => void;
  openEdit: (tx: Transaction) => void;
};

const TransactionFormContext = createContext<Ctx | null>(null);

export function useTransactionForm() {
  const ctx = useContext(TransactionFormContext);
  if (!ctx) throw new Error("useTransactionForm must be used inside TransactionFormProvider");
  return ctx;
}

const emptyValues = (accounts: { id: string }[], d: Defaults = {}): TransactionFormInput => ({
  type: d.type ?? "expense",
  accountId: d.accountId ?? accounts[0]?.id ?? "",
  amount: "",
  categoryId: d.categoryId ?? "",
  description: d.description ?? "",
  date: d.date ?? today(),
  notes: "",
  receiptPath: "",
  isOutflow: false,
  requestId: crypto.randomUUID(),
});

export function TransactionFormProvider({
  accounts,
  categories,
  locale,
  userId,
  children,
}: {
  accounts: { id: string; name: string }[];
  categories: Category[];
  locale: string;
  userId: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [initial, setInitial] = useState<TransactionFormInput>(() => emptyValues(accounts));
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const idle = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const id = idle ? idle(() => void loadBody(), { timeout: 4000 }) : window.setTimeout(() => void loadBody(), 2500);
    return () => (idle ? (window as { cancelIdleCallback?: (n: number) => void }).cancelIdleCallback?.(id) : window.clearTimeout(id));
  }, []);

  const openCreate = useCallback(
    (defaults?: Defaults) => {
      setEditing(null);
      setInitial(emptyValues(accounts, defaults));
      setNonce((n) => n + 1);
      setOpen(true);
    },
    [accounts],
  );

  const openEdit = useCallback((tx: Transaction) => {
    setEditing(tx);
    setInitial({
      type: tx.type === "income" || tx.type === "adjustment" ? tx.type : "expense",
      accountId: tx.account_id,
      amount: String(tx.amount),
      categoryId: tx.category_id ?? "",
      description: tx.description ?? "",
      date: tx.transaction_date,
      notes: tx.notes ?? "",
      receiptPath: tx.receipt_url ?? "",
      isOutflow: tx.is_outflow,
      requestId: undefined,
    });
    setNonce((n) => n + 1);
    setOpen(true);
  }, []);

  const value = useMemo(() => ({ openCreate, openEdit }), [openCreate, openEdit]);

  return (
    <TransactionFormContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-[1.75rem] max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] max-sm:data-open:slide-in-from-bottom-full">
          <span aria-hidden="true" className="mx-auto -mt-2 h-1 w-10 rounded-full bg-muted-foreground/30 sm:hidden" />
          <TransactionForm
            key={nonce}
            editing={editing}
            initial={initial}
            accounts={accounts}
            categories={categories}
            locale={locale}
            userId={userId}
            onDone={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </TransactionFormContext.Provider>
  );
}

