import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "@/lib/env";

/**
 * Rate limiting tiers. Redis (Upstash) is the real limiter: a sliding window shared by every
 * app instance. Without Redis we fall back to per-process memory, which is fine for local
 * development but NOT a real limit in production (each serverless instance has its own memory).
 */
export const TIERS = {
  global: { limit: 300, windowSec: 60, failOpen: true },
  auth: { limit: 20, windowSec: 600, failOpen: false },
  authAccount: { limit: 8, windowSec: 900, failOpen: false },
  // A 6-digit code has a million values; 6 tries per 5 minutes per user makes guessing hopeless.
  mfa: { limit: 6, windowSec: 300, failOpen: false },
  passwordReset: { limit: 3, windowSec: 3600, failOpen: false },
  write: { limit: 120, windowSec: 60, failOpen: true },
  ai: { limit: 15, windowSec: 3600, failOpen: false },
  aiChat: { limit: 40, windowSec: 3600, failOpen: false },
  aiReceipt: { limit: 20, windowSec: 3600, failOpen: false },
  export: { limit: 20, windowSec: 3600, failOpen: false },
  restore: { limit: 5, windowSec: 3600, failOpen: false },
  admin: { limit: 120, windowSec: 60, failOpen: false },
} as const;

export type Tier = keyof typeof TIERS;

export type LimitResult = { ok: boolean; remaining: number; retryAfter: number };

const redis = env().UPSTASH_REDIS_REST_URL
  ? new Redis({ url: env().UPSTASH_REDIS_REST_URL!, token: env().UPSTASH_REDIS_REST_TOKEN! })
  : null;

const limiters = new Map<string, Ratelimit>();
const limiterFor = (tier: Tier, limit: number) => {
  // Keyed by limit too: an admin-set cap needs its own limiter (and its own counters).
  const key = `${tier}:${limit}`;
  let l = limiters.get(key);
  if (!l && redis) {
    l = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, `${TIERS[tier].windowSec} s`), prefix: `hisabai:rl:${key}`, analytics: false });
    limiters.set(key, l);
  }
  return l;
};

// ---- in-memory fallback (development only) ----
const hits = new Map<string, number[]>();
let lastSweep = 0;
function memoryLimit(tier: Tier, id: string, limit: number): LimitResult {
  const { windowSec } = TIERS[tier];
  const now = Date.now();
  const windowMs = windowSec * 1000;
  const key = `${tier}:${id}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const ok = recent.length < limit;
  if (ok) recent.push(now);
  hits.set(key, recent);

  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 3_600_000) hits.delete(k);
  }
  return { ok, remaining: Math.max(limit - recent.length, 0), retryAfter: ok ? 0 : Math.ceil((recent[0] + windowMs - now) / 1000) };
}

let warned = false;

/** `limitOverride` lets an admin-configured cap replace the tier's built-in limit (the window stays the same). */
export async function rateLimit(tier: Tier, identifier: string, limitOverride?: number): Promise<LimitResult> {
  const cfg = TIERS[tier];
  const limit = limitOverride ?? cfg.limit;
  const limiter = limiterFor(tier, limit);

  if (!limiter) {
    if (process.env.NODE_ENV === "production" && !warned) {
      warned = true;
      console.warn("[rate-limit] UPSTASH_REDIS_REST_URL is not set: using per-instance memory, which is not a real limit in production.");
    }
    return memoryLimit(tier, identifier, limit);
  }

  try {
    const r = await limiter.limit(identifier);
    return { ok: r.success, remaining: r.remaining, retryAfter: r.success ? 0 : Math.max(Math.ceil((r.reset - Date.now()) / 1000), 1) };
  } catch (error) {
    // Redis unreachable: keep reads/writes flowing, but never leave auth, AI, export or restore unthrottled.
    console.error("[rate-limit] backend error", tier, error);
    return cfg.failOpen ? { ok: true, remaining: 0, retryAfter: 0 } : { ok: false, remaining: 0, retryAfter: 30 };
  }
}

/** Best-effort client IP behind Vercel / proxies. */
export function clientIp(headers: Headers): string {
  return (
    headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

export const tooManyRequests = (retryAfter: number) =>
  new Response(JSON.stringify({ error: "rate_limited", retryAfter }), {
    status: 429,
    headers: { "Content-Type": "application/json", "Retry-After": String(retryAfter), "Cache-Control": "no-store" },
  });
