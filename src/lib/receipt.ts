/** Receipt attachments: one limit for the form, the scan endpoint and the storage bucket (migration 023). */
export const RECEIPT_MAX_BYTES = 2 * 1024 * 1024;
export const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

export type ReceiptProblem = { code: "type" } | { code: "size"; mb: string };

/** Why a chosen file cannot be attached, or null when it is fine. `mb` is the file's size, for the message. */
export function receiptProblem(file: { size: number; type: string }): ReceiptProblem | null {
  if (!(RECEIPT_TYPES as readonly string[]).includes(file.type)) return { code: "type" };
  if (file.size > RECEIPT_MAX_BYTES) return { code: "size", mb: (file.size / (1024 * 1024)).toFixed(2) };
  return null;
}
