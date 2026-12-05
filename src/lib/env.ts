import { z } from "zod";
import { deriveSecretsKey, isMasterKey } from "@/lib/secrets";

/**
 * Validated server environment. Parsed once, lazily, so `next build` doesn't need runtime secrets.
 * Empty strings count as unset (an empty `FOO=` line in .env must not look like a value).
 * Error messages name variables, never values.
 */
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema.optional());

const schema = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(10),
    NEXT_PUBLIC_SITE_URL: z.preprocess(blankToUndefined, z.url().default("http://localhost:3000")),
    /** Shown on the Terms and Privacy pages. Server only; the pages are rendered on the server. */
    CONTACT_EMAIL: optional(z.email()),

    /** Encrypts secrets stored from the admin screen (the AI key). 32 random bytes, base64: `openssl rand -base64 32`. Server and worker only. */
    SECRETS_ENCRYPTION_KEY: optional(z.string().refine(isMasterKey, "must be 32 random bytes, base64 encoded")),
    /** Encrypts every money amount in the database. Same format as above, but a different key. Losing it loses the amounts. Server and worker only. */
    DATA_ENCRYPTION_KEY: optional(z.string().refine(isMasterKey, "must be 32 random bytes, base64 encoded")),
    /** Google AI Studio (Gemini) key for the assistant, insights and receipt scanning. Admin > Settings > AI key replaces it. */
    GEMINI_API_KEY: optional(z.string().min(10)),
    /** Earlier name of GEMINI_API_KEY, still read so an existing deployment keeps working. Prefer GEMINI_API_KEY. */
    ANTHROPIC_API_KEY: optional(z.string().min(10)),
    /** The model to use (default: see DEFAULT_GEMINI_MODEL). Admin > Settings > AI replaces it. */
    GEMINI_MODEL: z.preprocess(blankToUndefined, z.string().min(3).optional()),
    /** Replaces the model with canned text for local pipeline tests. Refused in production. */
    AI_STUB: z.preprocess((v) => v === "1" || v === "true", z.boolean()),

    UPSTASH_REDIS_REST_URL: optional(z.url()),
    UPSTASH_REDIS_REST_TOKEN: optional(z.string().min(10)),

    NEXT_PUBLIC_TURNSTILE_SITE_KEY: optional(z.string().min(5)),
    TURNSTILE_SECRET_KEY: optional(z.string().min(5)),
  })
  .refine((e) => !(e.AI_STUB && process.env.NODE_ENV === "production"), { message: "AI_STUB must not be enabled in production", path: ["AI_STUB"] })
  .refine((e) => !(process.env.NODE_ENV === "production" && !e.DATA_ENCRYPTION_KEY), {
    message: "DATA_ENCRYPTION_KEY is required in production",
    path: ["DATA_ENCRYPTION_KEY"],
  })
  // Half-configured features are bugs, not "disabled": fail loudly.
  .refine((e) => !!e.UPSTASH_REDIS_REST_URL === !!e.UPSTASH_REDIS_REST_TOKEN, {
    message: "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be set together",
    path: ["UPSTASH_REDIS_REST_URL"],
  })
  .refine((e) => !!e.NEXT_PUBLIC_TURNSTILE_SITE_KEY === !!e.TURNSTILE_SECRET_KEY, {
    message: "NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY must be set together",
    path: ["TURNSTILE_SECRET_KEY"],
  });

export type Env = z.output<typeof schema>;

/** Pure parser (exported for tests). */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `${i.path.join(".") || "(env)"}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${problems}`);
  }
  return result.data;
}

let cached: Env | undefined;
export function env(): Env {
  return (cached ??= parseEnv(process.env));
}

/**
 * Keys that can encrypt or decrypt an admin-entered secret, newest first: SECRETS_ENCRYPTION_KEY when set, then the one
 * derived from DATA_ENCRYPTION_KEY. The first is used to save; all are tried to read, so adding or removing
 * SECRETS_ENCRYPTION_KEY later does not strand a stored secret.
 */
export function secretsKeys(): string[] {
  const e = env();
  return [e.SECRETS_ENCRYPTION_KEY, e.DATA_ENCRYPTION_KEY ? deriveSecretsKey(e.DATA_ENCRYPTION_KEY) : undefined].filter((k): k is string => !!k);
}
