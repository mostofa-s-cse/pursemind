import { z } from "zod";

/** Type DELETE to confirm; the password is re-checked on the server (see deleteAccount). Messages are settings-namespace i18n keys. */
export const deleteAccountSchema = z.object({
  password: z.string().min(1, "settings:danger.errors.passwordRequired").max(200),
  confirm: z.literal("DELETE", "settings:danger.errors.confirm"),
});

export type DeleteAccountInput = z.input<typeof deleteAccountSchema>;
