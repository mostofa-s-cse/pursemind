import { z } from "zod";

export const ROLES = ["user", "support", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const roleSchema = z.enum(ROLES);

type Subject = { role?: string | null; suspended_at?: string | null } | null | undefined;

/** Suspended accounts lose every privilege, whatever their stored role says. */
export const isAdmin = (p: Subject): boolean => !!p && p.role === "admin" && !p.suspended_at;
export const isSupport = (p: Subject): boolean => !!p && (p.role === "support" || p.role === "admin") && !p.suspended_at;
