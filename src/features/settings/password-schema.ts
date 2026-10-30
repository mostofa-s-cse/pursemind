import { z } from "zod";

/** Current password, then the new one twice. Pure, so it is unit-tested; the server action re-checks it. */
export const passwordSchema = z
  .object({
    current: z.string().min(1, "validation.currentRequired").max(200),
    password: z
      .string()
      .min(8, "validation.passwordShort")
      .max(72, "validation.passwordShort")
      .regex(/[a-z]/, "validation.passwordShort")
      .regex(/[A-Z]/, "validation.passwordShort")
      .regex(/[0-9]/, "validation.passwordShort"),
    confirm: z.string().max(72),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "validation.passwordMismatch" })
  .refine((v) => v.password !== v.current, { path: ["password"], message: "validation.passwordSame" });
