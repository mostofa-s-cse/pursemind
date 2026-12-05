import { z } from "zod";

/**
 * Platform settings (see docs/ADMIN_PLAN.md). Pure module: used by the settings reader, the proxy, the admin form
 * and tests. Readers never throw: a malformed stored value falls back to its default, so a bad edit can't take the
 * site down. Writers validate strictly (the database re-checks the security-relevant keys).
 */

const text = (max: number) => z.string().trim().max(max);

export const featuresSchema = z.object({
  ai: z.boolean().default(true),
  export: z.boolean().default(true),
  restore: z.boolean().default(true),
  receipt_scan: z.boolean().default(true),
});

export const maintenanceSchema = z.object({
  enabled: z.boolean().default(false),
  message_en: text(300).default(""),
  message_bn: text(300).default(""),
});

export const announcementSchema = z.object({
  enabled: z.boolean().default(false),
  level: z.enum(["info", "warning"]).default("info"),
  text_en: text(300).default(""),
  text_bn: text(300).default(""),
});

const perHour = z.number().int().min(1).max(500);
export const aiLimitsSchema = z.object({
  model: z.string().trim().regex(/^[a-z0-9][a-z0-9._-]{2,79}$/i, "Use a model id such as gemini-3.1-flash-lite").optional(),
  insights_per_hour: perHour.optional(),
  chat_per_hour: perHour.optional(),
  receipt_per_hour: perHour.optional(),
});

/**
 * Capacity-tuning rate limits an admin may change. The sign-in, MFA and password-reset tiers are deliberately not
 * here: they stop guessing attacks, and loosening them (by mistake or from a hijacked admin account) would remove that.
 * The bounds are repeated in `admin_set_setting` (migration 022).
 */
export const RATE_LIMIT_FIELDS = {
  write_per_min: { tier: "write", label: "Changes per user", unit: "minute", min: 10, max: 600 },
  global_per_min: { tier: "global", label: "Requests per visitor (IP)", unit: "minute", min: 60, max: 3000 },
  export_per_hour: { tier: "export", label: "Exports per user", unit: "hour", min: 1, max: 200 },
  restore_per_hour: { tier: "restore", label: "Restores per user", unit: "hour", min: 1, max: 50 },
} as const;
export type RateLimitField = keyof typeof RATE_LIMIT_FIELDS;

const rateField = (f: RateLimitField) => z.number().int().min(RATE_LIMIT_FIELDS[f].min).max(RATE_LIMIT_FIELDS[f].max).optional();
export const rateLimitsSchema = z.object({
  write_per_min: rateField("write_per_min"),
  global_per_min: rateField("global_per_min"),
  export_per_hour: rateField("export_per_hour"),
  restore_per_hour: rateField("restore_per_hour"),
});

export const THEMES = ["light", "dark", "system"] as const;
export const LANGUAGES = ["en", "bn"] as const;
/**
 * Site-wide starting point for people who have not chosen for themselves. Their own choice (language cookie, theme
 * toggle) always wins. No language means "follow the browser", which is how the site behaved before this setting.
 */
export const defaultsSchema = z.object({ language: z.enum(LANGUAGES).optional(), theme: z.enum(THEMES).default("system") });
export const DELETION_GRACE_OPTIONS = [15, 30] as const;
export const deletionSchema = z.object({ grace_days: z.union([z.literal(15), z.literal(30)]).default(30) });

export const SIGNUP_MODES = ["open", "closed", "domains"] as const;
export const signupPolicySchema = z.object({ mode: z.enum(SIGNUP_MODES).default("open"), domains: z.array(z.string()).default([]) });
export const blocklistSchema = z.object({ emails: z.array(z.string()).default([]), domains: z.array(z.string()).default([]) });

export type Defaults = z.output<typeof defaultsSchema>;
export type Features = z.output<typeof featuresSchema>;
export type Maintenance = z.output<typeof maintenanceSchema>;
export type Announcement = z.output<typeof announcementSchema>;
export type AiLimits = z.output<typeof aiLimitsSchema>;
export type RateLimits = z.output<typeof rateLimitsSchema>;

export type PublicSettings = {
  signup_mode: (typeof SIGNUP_MODES)[number];
  maintenance: Maintenance;
  features: Features;
  ai_limits: AiLimits;
  rate_limits: RateLimits;
  announcement: Announcement;
  defaults: Defaults;
};

const orDefault = <T extends z.ZodType>(schema: T, raw: unknown): z.output<T> => {
  const parsed = schema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : schema.parse({});
};

export const DEFAULT_SETTINGS: PublicSettings = {
  signup_mode: "open",
  maintenance: maintenanceSchema.parse({}),
  features: featuresSchema.parse({}),
  ai_limits: aiLimitsSchema.parse({}),
  rate_limits: rateLimitsSchema.parse({}),
  announcement: announcementSchema.parse({}),
  defaults: defaultsSchema.parse({}),
};

/** Turns the database's public_settings() JSON into typed settings; anything unreadable becomes the default. */
export function parsePublicSettings(raw: unknown): PublicSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const mode = z.enum(SIGNUP_MODES).safeParse(r.signup_mode);
  return {
    signup_mode: mode.success ? mode.data : "open",
    maintenance: orDefault(maintenanceSchema, r.maintenance),
    features: orDefault(featuresSchema, r.features),
    ai_limits: orDefault(aiLimitsSchema, r.ai_limits),
    rate_limits: orDefault(rateLimitsSchema, r.rate_limits),
    announcement: orDefault(announcementSchema, r.announcement),
    defaults: orDefault(defaultsSchema, r.defaults),
  };
}

/** Text of the site-wide banner for a locale, or null when nothing should be shown. Maintenance outranks an announcement. */
export function bannerFor(s: PublicSettings, locale: string): { level: "info" | "warning"; text: string; kind: "maintenance" | "announcement" } | null {
  const pick = (en: string, bn: string) => (locale === "bn" ? bn || en : en || bn);
  if (s.maintenance.enabled) {
    const text = pick(s.maintenance.message_en, s.maintenance.message_bn);
    return { level: "warning", kind: "maintenance", text: text || (locale === "bn" ? "রক্ষণাবেক্ষণ চলছে। এখন শুধু দেখা যাবে, বদলানো যাবে না।" : "We are doing maintenance. You can look around but changes are paused.") };
  }
  if (s.announcement.enabled) {
    const text = pick(s.announcement.text_en, s.announcement.text_bn);
    if (text) return { level: s.announcement.level, kind: "announcement", text };
  }
  return null;
}

/** Paths that keep working while maintenance mode blocks writes (sign-in, auth links, health checks and the admin area itself). */
export const MAINTENANCE_EXEMPT = ["/login", "/signup", "/forgot-password", "/reset-password", "/auth", "/api/health", "/admin"];
export const isMaintenanceExempt = (pathname: string) => MAINTENANCE_EXEMPT.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/** Splits a textarea (one entry per line, or separated by commas/spaces), lowercases, removes duplicates. */
export const parseList = (raw: string): string[] => [...new Set(raw.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean))];

const DOMAIN = /^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const EMAIL = /^[^\s@]{1,64}@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export const isDomain = (s: string) => DOMAIN.test(s);
export const isEmailAddress = (s: string) => EMAIL.test(s);
