import { z } from "zod";
import { ACCOUNT_TYPES, PROVIDERS } from "@/types/domain";
import { moneyInputOrZero } from "@/lib/validation";

export const accountSchema = z.object({
  name: z.string().trim().min(1, "validation.nameRequired").max(80, "validation.tooLong"),
  type: z.enum(ACCOUNT_TYPES),
  provider: z
    .union([z.enum(PROVIDERS), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : null)),
  openingBalance: moneyInputOrZero,
  accountLast4: z
    .string()
    .trim()
    .regex(/^\d{0,4}$/, "validation.last4")
    .optional()
    .transform((v) => (v ? v : null)),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "validation.colorInvalid"),
  icon: z.string().min(1).max(40),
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
