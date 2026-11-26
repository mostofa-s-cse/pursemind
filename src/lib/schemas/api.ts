import { z } from "zod";
import { RECEIPT_MAX_BYTES } from "@/lib/receipt";
import { isoDateSchema } from "./common";

/** Query string for GET /api/export. A range wider than 10 years is refused (protects memory and the DB). */
export const exportQuerySchema = z
  .object({
    format: z.enum(["csv", "xlsx", "pdf"]),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { message: "from must not be after to", path: ["from"] })
  .refine((v) => !v.from || !v.to || (Date.parse(v.to) - Date.parse(v.from)) / 86_400_000 <= 3660, { message: "range too wide", path: ["to"] });

export const authCallbackSchema = z.object({ code: z.string().min(8).max(512) });

export const receiptUploadSchema = z.object({
  file: z
    .instanceof(File)
    .refine((f) => ["image/jpeg", "image/png", "image/webp"].includes(f.type), "unsupported type")
    .refine((f) => f.size > 0 && f.size <= RECEIPT_MAX_BYTES, "file size"),
});

// ---- backup file (POST /api/restore) ----------------------------------------------------------
// Everything the SQL restore function reads is validated first, and unknown keys are stripped, so the
// database only ever sees well-typed, known fields.
const numeric = z.union([z.number().finite(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]);
const money = numeric.refine((n) => Math.abs(n) < 1e16);
const text = (max: number) => z.string().max(max);
const nullableText = (max: number) => z.string().max(max).nullable().optional();
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const uuid = z.uuid();
const nullableUuid = z.uuid().nullable().optional();
const date = isoDateSchema;
const nullableDate = isoDateSchema.nullable().optional();
const MAX_ROWS = 100_000;
/** A note body in a backup is the editor's JSON document as text; anything else would make the note unreadable. */
const isDocText = (s: string) => {
  try {
    const v: unknown = JSON.parse(s);
    return typeof v === "object" && v !== null && !Array.isArray(v) && (v as { type?: unknown }).type === "doc";
  } catch {
    return false;
  }
};
const rows = <T extends z.ZodType>(row: T) => z.array(row).max(MAX_ROWS).default([]);

export const backupSchema = z.object({
  // "hisabai" is the name before the rename; old backups must still restore.
  app: z.enum(["pursemind", "hisabai"]),
  version: z.literal(1),
  exportedAt: z.string().max(40).optional(),
  accounts: rows(z.object({
    id: uuid, name: text(80).min(1), type: z.enum(["cash", "bank", "mobile_wallet", "savings", "other"]),
    provider: z.enum(["bkash", "nagad", "rocket", "upay", "other"]).nullable().optional(),
    opening_balance: money, currency: text(8).optional(), account_last4: z.string().regex(/^[0-9]{0,4}$/).nullable().optional(),
    color: color.optional(), icon: text(40).optional(), is_active: z.boolean().optional(),
    bank_name: nullableText(80), account_number: z.string().regex(/^[0-9A-Za-z -]{4,34}$/).nullable().optional(), account_holder: nullableText(80),
    branch_name: nullableText(80), bank_address: nullableText(200), card_last4: z.string().regex(/^[0-9]{4}$/).nullable().optional(), card_number: z.string().regex(/^[0-9]{12,19}$/).nullable().optional(),
    card_expiry: z.string().regex(/^(0[1-9]|1[0-2])\/[0-9]{2}$/).nullable().optional(), card_type: z.enum(["visa", "mastercard", "amex", "unionpay", "nexus", "other"]).nullable().optional(),
  })),
  categories: rows(z.object({
    id: uuid, slug: nullableText(60), name: text(60).min(1), name_bn: nullableText(60),
    kind: z.enum(["income", "expense"]), color: color.optional(), icon: text(40).optional(), is_default: z.boolean().optional(),
  })),
  transfers: rows(z.object({
    id: uuid, from_account_id: uuid, to_account_id: uuid, amount: money, fee: money.optional(), transfer_date: date, description: nullableText(200),
  })),
  recurring_transactions: rows(z.object({
    id: uuid, account_id: uuid, category_id: nullableUuid, type: z.enum(["income", "expense"]), amount: money,
    description: text(200), frequency: z.enum(["daily", "weekly", "monthly", "yearly"]), interval_count: z.number().int().min(1).max(52).optional(),
    start_date: date, next_run_date: date, end_date: nullableDate, remind_days_before: z.number().int().min(0).max(30).optional(), is_active: z.boolean().optional(),
  })),
  transactions: rows(z.object({
    id: uuid.optional(), account_id: uuid, type: z.enum(["income", "expense", "transfer", "adjustment"]), amount: money, is_outflow: z.boolean().optional(),
    category_id: nullableUuid, description: nullableText(500), transaction_date: date, notes: nullableText(2000),
    receipt_url: nullableText(300), transfer_id: nullableUuid, recurring_id: nullableUuid,
  })),
  transaction_splits: rows(z.object({ transaction_id: uuid, category_id: nullableUuid, account_id: nullableUuid.optional(), amount: money, position: z.number().int().min(0).max(32767) })),
  budgets: rows(z.object({ category_id: uuid, month: date, amount: money })),
  savings_goals: rows(z.object({
    id: uuid, name: text(80).min(1), target_amount: money, target_date: nullableDate, color: color.optional(), icon: text(40).optional(),
  })),
  goal_contributions: rows(z.object({
    goal_id: uuid, amount: money, kind: z.enum(["deposit", "withdraw"]), contribution_date: date, note: nullableText(200),
  })),
  debts: rows(z.object({
    id: uuid, person_name: text(80).min(1), direction: z.enum(["lent", "borrowed"]), principal: money,
    paid_amount: money.optional(), due_date: nullableDate, notes: nullableText(500),
  })),
  debt_payments: rows(z.object({ debt_id: uuid, amount: money, payment_date: date })),
  note_folders: rows(z.object({ id: uuid, name: text(60).min(1), created_at: z.string().max(40).optional() })),
  notes: rows(z.object({
    id: uuid, folder_id: nullableUuid, title: text(200), body: z.string().max(200_000).refine(isDocText), pinned: z.boolean().optional(),
    created_at: z.string().max(40).optional(), updated_at: z.string().max(40).optional(),
  })),
  todos: rows(z.object({
    id: uuid, title: text(200).min(1), due_date: nullableDate, done: z.boolean().optional(), done_at: z.string().max(40).nullable().optional(), created_at: z.string().max(40).optional(),
  })),
});

export type Backup = z.infer<typeof backupSchema>;
