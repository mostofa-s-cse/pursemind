import { z } from "zod";
import { announcementSchema, LANGUAGES, THEMES, defaultsSchema, featuresSchema, isDomain, isEmailAddress, maintenanceSchema, parseList, RATE_LIMIT_FIELDS, SIGNUP_MODES, type RateLimitField } from "@/lib/settings/schema";

/**
 * Admin form input for platform settings. Pure (no server imports) so it can be unit-tested. The form sends plain
 * strings (text areas, number boxes); these schemas turn them into the JSON stored in `app_settings`. The database
 * re-checks the sign-up and blocklist values, so this is the friendly first wall, not the only one.
 */

const password = z.string().min(1, "Enter your password").max(200);

/** A text area of domains, one per line (or comma separated), checked entry by entry so the message names the bad one. */
const domainList = (max: number) =>
  z
    .string()
    .max(20_000, "That list is too long")
    .transform(parseList)
    .superRefine((list, ctx) => {
      if (list.length > max) ctx.addIssue({ code: "custom", message: `Up to ${max} entries` });
      const bad = list.find((d) => !isDomain(d));
      if (bad) ctx.addIssue({ code: "custom", message: `"${bad.slice(0, 60)}" is not a valid domain (example: example.com)` });
    });

const emailList = (max: number) =>
  z
    .string()
    .max(40_000, "That list is too long")
    .transform(parseList)
    .superRefine((list, ctx) => {
      if (list.length > max) ctx.addIssue({ code: "custom", message: `Up to ${max} entries` });
      const bad = list.find((e) => !isEmailAddress(e));
      if (bad) ctx.addIssue({ code: "custom", message: `"${bad.slice(0, 60)}" is not a valid email address` });
    });

/** A number box where blank means "no override". */
const optionalPerHour = z
  .string()
  .trim()
  .max(6)
  .transform((s, ctx) => {
    if (s === "") return undefined;
    const n = Number(s);
    if (!Number.isInteger(n) || n < 1 || n > 500) {
      ctx.addIssue({ code: "custom", message: "Use a whole number from 1 to 500, or leave blank for the default" });
      return z.NEVER;
    }
    return n;
  });

export const signupPolicyForm = z
  .object({ mode: z.enum(SIGNUP_MODES), domains: domainList(100) })
  .refine((v) => v.mode !== "domains" || v.domains.length > 0, { path: ["domains"], message: "Add at least one domain or choose another mode" });

export const blocklistForm = z.object({ emails: emailList(200), domains: domainList(100) });

export const maintenanceForm = maintenanceSchema;
export const announcementForm = announcementSchema;
export const featuresForm = featuresSchema;

export const aiLimitsForm = z
  .object({
    model: z
      .string()
      .trim()
      .max(80)
      .refine((s) => s === "" || /^[a-z0-9][a-z0-9._-]{2,79}$/i.test(s), "Use a model id such as claude-opus-5-5 or gemini-3.8-flash"),
    insights_per_hour: optionalPerHour,
    chat_per_hour: optionalPerHour,
    receipt_per_hour: optionalPerHour,
  })
  // Blank entries are left out so the built-in default applies.
  .transform(({ model, ...caps }) => {
    const out: Record<string, string | number> = {};
    if (model) out.model = model;
    for (const [k, v] of Object.entries(caps)) if (v !== undefined) out[k] = v;
    return out;
  });

/** A whole number within one field's bounds; blank means "use the built-in default". */
const rateBox = (f: RateLimitField) =>
  z
    .string()
    .trim()
    .max(6)
    .transform((s, ctx) => {
      if (s === "") return undefined;
      const { min, max } = RATE_LIMIT_FIELDS[f];
      const n = Number(s);
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: `Use a whole number from ${min} to ${max}, or leave blank for the default` });
        return z.NEVER;
      }
      return n;
    });

export const rateLimitsForm = z
  .object({
    write_per_min: rateBox("write_per_min"),
    global_per_min: rateBox("global_per_min"),
    export_per_hour: rateBox("export_per_hour"),
    restore_per_hour: rateBox("restore_per_hour"),
  })
  .transform((v) => Object.fromEntries(Object.entries(v).filter(([, n]) => n !== undefined)) as Record<string, number>);

/** The form's "Follow the browser" choice is stored by leaving the language out. */
export const defaultsForm = z
  .object({ language: z.enum(["auto", ...LANGUAGES]), theme: z.enum(THEMES) })
  .transform(({ language, theme }) => (language === "auto" ? { theme } : { language, theme }));
export const deletionForm = z.object({ grace_days: z.coerce.number().pipe(z.union([z.literal(15), z.literal(30)])) });

/** Anthropic keys look like sk-ant-...; the check is loose on purpose (formats change) but rejects pasted spaces and junk. */
export const aiKeySchema = z.object({ key: z.string().trim().min(20, "That looks too short for an API key").max(300, "That looks too long for an API key").regex(/^[A-Za-z0-9._-]+$/, "Use the key only, with no spaces or quotes"), password });
export const clearAiKeySchema = z.object({ password });

export const SETTING_KEYS = ["signup_policy", "blocklist", "features", "ai_limits", "rate_limits", "maintenance", "announcement", "defaults", "deletion"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

export const saveSettingSchema = z.discriminatedUnion("key", [
  z.object({ key: z.literal("signup_policy"), value: signupPolicyForm, password }),
  z.object({ key: z.literal("blocklist"), value: blocklistForm, password }),
  z.object({ key: z.literal("features"), value: featuresForm, password }),
  z.object({ key: z.literal("ai_limits"), value: aiLimitsForm, password }),
  z.object({ key: z.literal("rate_limits"), value: rateLimitsForm, password }),
  z.object({ key: z.literal("maintenance"), value: maintenanceForm, password }),
  z.object({ key: z.literal("announcement"), value: announcementForm, password }),
  z.object({ key: z.literal("defaults"), value: defaultsForm, password }),
  z.object({ key: z.literal("deletion"), value: deletionForm, password }),
]);

export type SaveSettingInput = z.input<typeof saveSettingSchema>;
