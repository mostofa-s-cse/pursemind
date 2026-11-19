import { normalizeNumberInput } from "@/lib/money";

export type SplitRow = { categoryId: string; amount: string };

export const MIN_SPLIT_ROWS = 2;
export const MAX_SPLIT_ROWS = 20;

export const toPaisa = (value: string): number => {
  const n = Number(normalizeNumberInput(value ?? ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
};

export const sumPaisa = (rows: Pick<SplitRow, "amount">[]): number => rows.reduce((sum, r) => sum + toPaisa(r.amount), 0);

export const formatPaisa = (paisa: number): string => (paisa > 0 ? (paisa / 100).toFixed(2) : "");

export const seedSplits = (categoryId: string, amount: string): SplitRow[] => [
  { categoryId, amount },
  { categoryId: "", amount: "" },
];

export const collapseSplits = (rows: SplitRow[]): SplitRow => ({
  categoryId: rows[0]?.categoryId ?? "",
  amount: formatPaisa(sumPaisa(rows)),
});
