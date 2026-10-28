import { z } from "zod";
import { roleSchema } from "@/lib/admin/roles";

/** Admin input. Pure (no server imports) so it can be unit-tested. Messages are plain English: the admin UI is English only. */

const userId = z.uuid("Not a valid user");
const password = z.string().min(1, "Enter your password").max(200);

export const signOutUserSchema = z.object({ userId });
export const unsuspendUserSchema = z.object({ userId });

export const suspendUserSchema = z.object({
  userId,
  reason: z.string().trim().min(3, "Give a reason (at least 3 characters)").max(300, "Keep the reason under 300 characters"),
});

export const changeRoleSchema = z.object({ userId, role: roleSchema, password });

/** The admin types the target's email as a deliberate second confirmation. */
export const deleteUserSchema = z.object({ userId, confirmEmail: z.string().trim().min(1, "Type the user's email to confirm").max(320), password });

export type SuspendUserInput = z.input<typeof suspendUserSchema>;
export type ChangeRoleInput = z.input<typeof changeRoleSchema>;
export type DeleteUserInput = z.input<typeof deleteUserSchema>;

/** Keyset cursor for the user list: "<created_at ISO>|<uuid>", base64url encoded so it is safe in a URL. */
export const encodeCursor = (createdAt: string, id: string): string => Buffer.from(`${createdAt}|${id}`).toString("base64url");

export function decodeCursor(raw: string | undefined): { createdAt: string; id: string } | null {
  if (!raw || raw.length > 200) return null;
  try {
    const [createdAt, id] = Buffer.from(raw, "base64url").toString("utf8").split("|");
    const ok = z.iso.datetime({ offset: true }).safeParse(createdAt).success && z.uuid().safeParse(id).success;
    return ok ? { createdAt, id } : null;
  } catch {
    return null;
  }
}

export const userListSearchSchema = z.object({
  q: z.string().trim().min(1).max(100).optional().catch(undefined),
  after: z.string().max(200).optional().catch(undefined),
});
