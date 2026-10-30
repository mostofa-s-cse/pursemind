import { z } from "zod";

/** New password plus the same password typed again. Pure, so it is unit-tested; the server action re-checks it. */
export const passwordSchema = z
  .object({
    password: z
      .string()
      .min(8, "validation.passwordShort")
      .max(72, "validation.passwordShort")
      .regex(/[a-z]/, "validation.passwordShort")
      .regex(/[A-Z]/, "validation.passwordShort")
      .regex(/[0-9]/, "validation.passwordShort"),
    confirm: z.string().max(72),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "validation.passwordMismatch" });
