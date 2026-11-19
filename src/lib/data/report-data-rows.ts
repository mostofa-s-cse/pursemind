export type ExportSplit = { category: string; amount: number };

export type ExportRow = {
  date: string;
  type: string;
  account: string;
  category: string;
  description: string;
  amount: number;
  signed: number;
  notes: string;
  splits?: ExportSplit[];
};

export const UNCATEGORISED = "Uncategorised";

type PlainExportSource = {
  transaction_date: string;
  type: string;
  is_outflow: boolean;
  amount: number;
  description: string | null;
  notes: string | null;
  account: { name: string } | null;
  category: { name: string } | null;
  splits?: { amount: number; category: { name: string } | null }[];
};

export function toExportRow(x: PlainExportSource): ExportRow {
  const splits = (x.splits ?? []).map((s) => ({ category: s.category?.name ?? UNCATEGORISED, amount: s.amount }));
  return {
    date: x.transaction_date,
    type: x.type,
    account: x.account?.name ?? "",
    category: splits.length ? splits.map((s) => `${s.category} ${s.amount}`).join("; ") : x.category?.name ?? "",
    description: x.description ?? "",
    amount: Number(x.amount),
    signed: x.type === "income" ? x.amount : x.type === "expense" ? -x.amount : x.is_outflow ? -x.amount : x.amount,
    notes: x.notes ?? "",
    ...(splits.length ? { splits } : {}),
  };
}
