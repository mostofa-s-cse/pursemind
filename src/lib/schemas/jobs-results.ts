import { z } from "zod";

/** Result shapes the worker returns, validated by the worker before storing and again by anything that reads them. */
export const exportResultSchema = z.object({
  path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(csv|xlsx|pdf)$/i),
  filename: z.string().max(120),
  bytes: z.number().int().nonnegative(),
  rows: z.number().int().nonnegative(),
});
export type ExportResult = z.infer<typeof exportResultSchema>;

export const restoreResultSchema = z.object({ accounts: z.number().int(), transactions: z.number().int(), goals: z.number().int() });
export type RestoreResult = z.infer<typeof restoreResultSchema>;
