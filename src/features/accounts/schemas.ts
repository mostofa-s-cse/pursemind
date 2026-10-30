import { z } from "zod";
import { ACCOUNT_TYPES, PROVIDERS } from "@/types/domain";
import { moneyInputOrZero } from "@/lib/validation";

export const CARD_TYPES = ["visa", "mastercard", "amex", "unionpay", "nexus", "other"] as const;

/** An optional free-text field: trimmed, length-limited, blank becomes null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "validation.tooLong")
    .optional()
    .transform((v) => (v ? v : null));

/** "MM/YY" with a real month. Cards stay valid through the end of their expiry month, so past dates are allowed (old cards). */
export const isCardExpiry = (v: string) => /^(0[1-9]|1[0-2])\/\d{2}$/.test(v);

export const accountSchema = z.object({
  name: z.string().trim().min(1, "validation.nameRequired").max(80, "validation.tooLong"),
  type: z.enum(ACCOUNT_TYPES),
  provider: z
    .union([z.enum(PROVIDERS), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : null)),
  openingBalance: moneyInputOrZero,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "validation.colorInvalid"),
  icon: z.string().min(1).max(40),
  // Optional bank and card details. Blank means "not given".
  bankName: optionalText(80),
  accountNumber: z
    .string()
    .trim()
    .max(40, "validation.tooLong")
    .transform((v) => v.replace(/[\s-]+/g, ""))
    .refine((v) => v === "" || /^[0-9A-Za-z]{4,34}$/.test(v), "validation.accountNumber")
    .optional()
    .transform((v) => (v ? v : null)),
  accountHolder: optionalText(80),
  branchName: optionalText(80),
  bankAddress: optionalText(200),
  // 12 to 19 digits are kept as the card number; a bare 4 digits (older entries) are kept as the last 4 only.
  cardNumber: z
    .string()
    .trim()
    .max(30, "validation.tooLong")
    .transform((v) => v.replace(/[\s-]+/g, ""))
    .refine((v) => v === "" || /^\d{4}$/.test(v) || /^\d{12,19}$/.test(v), "validation.cardNumber")
    .optional()
    .transform((v) => (v ? v : null)),
  cardExpiry: z
    .string()
    .trim()
    .refine((v) => v === "" || isCardExpiry(v), "validation.cardExpiry")
    .optional()
    .transform((v) => (v ? v : null)),
  cardType: z
    .union([z.enum(CARD_TYPES), z.literal("")])
    .optional()
    .transform((v) => (v ? v : null)),
});

export type AccountFormInput = z.input<typeof accountSchema>;
export type AccountValues = z.output<typeof accountSchema>;

export const PROVIDER_COLORS: Record<string, string> = {
  bkash: "#e2136e",
  nagad: "#f26522",
  rocket: "#8c3494",
  upay: "#1b6fb5",
};

export const TYPE_ICONS: Record<(typeof ACCOUNT_TYPES)[number], string> = {
  cash: "banknote",
  bank: "landmark",
  mobile_wallet: "smartphone",
  savings: "piggy-bank",
  other: "wallet",
};

export const SWATCHES = ["#10b981", "#0ea5e9", "#6366f1", "#e2136e", "#f26522", "#eab308", "#8c3494", "#64748b"];
