import { z } from "zod";
import { isoDate, moneyInput, optionalText } from "@/lib/validation";

export const goalSchema = z.object({
  name: z.string().trim().min(1, "validation.nameRequired").max(80, "validation.tooLong"),
  targetAmount: moneyInput,
  targetDate: z
    .union([isoDate, z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : null)),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  icon: z.string().min(1).max(40),
});

export const contributionSchema = z.object({
  goalId: z.uuid(),
  kind: z.enum(["deposit", "withdraw"]),
  amount: moneyInput,
  date: isoDate,
  note: optionalText(200),
});

export type GoalFormInput = z.input<typeof goalSchema>;
export type GoalValues = z.output<typeof goalSchema>;
export type ContributionFormInput = z.input<typeof contributionSchema>;
export type ContributionValues = z.output<typeof contributionSchema>;

export const GOAL_ICONS = ["target", "shield", "laptop", "smartphone", "plane", "home", "piggy-bank", "gift"] as const;
export const GOAL_COLORS = ["#f59e0b", "#10b981", "#0ea5e9", "#e2136e", "#8b5cf6", "#f26522", "#14b8a6", "#64748b"];
