import { z } from "zod";
import { isMasterKey } from "../src/lib/secrets";

/** Worker configuration. Parsed once at startup so a misconfigured worker refuses to run instead of failing per job. */
const num = (min: number, max: number, dflt: number) =>
  z.preprocess((v) => (v === undefined || v === "" ? undefined : Number(v)), z.number().int().min(min).max(max).default(dflt));

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(10),
  // The only secret with powers beyond a normal user: it lets the worker claim jobs and act as a job's owner.
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  // Encrypts every money amount; the worker needs it to post recurring transactions and to read amounts for insights and exports.
  DATA_ENCRYPTION_KEY: z.string().refine(isMasterKey, "must be 32 random bytes, base64 encoded"),
  WORKER_ID: z.string().min(1).max(60).default(`worker-${process.pid}`),
  WORKER_CONCURRENCY: num(1, 20, 4),
  WORKER_POLL_MS: num(100, 60_000, 1500),
  WORKER_LEASE_SECONDS: num(15, 900, 120),
  WORKER_SHUTDOWN_GRACE_MS: num(1000, 300_000, 30_000),
  GEMINI_API_KEY: z.preprocess((v) => (v === "" ? undefined : v), z.string().min(10).optional()),
  // Earlier name of GEMINI_API_KEY, still read so an existing deployment keeps working.
  ANTHROPIC_API_KEY: z.preprocess((v) => (v === "" ? undefined : v), z.string().min(10).optional()),
  GEMINI_MODEL: z.preprocess((v) => (v === "" ? undefined : v), z.string().min(3).optional()),
  NEXT_PUBLIC_SITE_URL: z.preprocess((v) => (v === "" ? undefined : v), z.url().default("http://localhost:3000")),
  AI_STUB: z.preprocess((v) => v === "1" || v === "true", z.boolean()),
});

export type WorkerEnv = z.output<typeof schema>;

export function loadWorkerEnv(source: Record<string, string | undefined> = process.env): WorkerEnv {
  const r = schema.safeParse(source);
  if (!r.success) {
    throw new Error(`Invalid worker configuration: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  }
  if (r.data.AI_STUB && process.env.NODE_ENV === "production") throw new Error("AI_STUB must not be enabled in production");
  return r.data;
}
