import { z } from "zod";

// Messages are i18n keys (auth namespace); the form translates them.
export const signInSchema = z.object({
  email: z.string().trim().pipe(z.email("errors.invalidEmail")),
  password: z.string().min(8, "errors.weakPassword"),
});

export const signUpSchema = signInSchema.extend({
  fullName: z.string().trim().min(1, "errors.nameRequired").max(80),
});

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;

export type AuthResult = { error?: string; confirmEmail?: boolean };
