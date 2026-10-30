import { z } from "zod";

// Messages are i18n keys (auth namespace); the form translates them.
export const emailSchema = z.string().trim().pipe(z.email("errors.invalidEmail"));

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(8, "errors.weakPassword"),
});

// Sign-up and password changes require a stronger password; sign-in only checks length so older accounts still work.
export const strongPassword = z
  .string()
  .min(8, "errors.weakPassword")
  .max(72, "errors.weakPassword")
  .regex(/[a-z]/, "errors.weakPassword")
  .regex(/[A-Z]/, "errors.weakPassword")
  .regex(/[0-9]/, "errors.weakPassword");

export const signUpSchema = signInSchema.extend({
  password: strongPassword,
  fullName: z.string().trim().min(1, "errors.nameRequired").max(80),
  // Must be ticked; the server re-checks it, so a crafted request cannot skip consent.
  acceptTerms: z.boolean().refine((v) => v, "errors.acceptTerms"),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: strongPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "errors.passwordMismatch" });

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;

export type AuthResult = { error?: string; confirmEmail?: boolean; sent?: boolean };

export const turnstileField = z.string().max(2048).optional();
