import "server-only";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { getAiKey } from "@/lib/ai/key";
import { createClient } from "@/lib/supabase/server";
import { rateLimit, tooManyRequests, type Tier } from "@/lib/security/rate-limit";
import { assertSameOrigin } from "@/lib/security/origin";
import { localeSchema } from "@/lib/schemas/common";
import { getSettings } from "@/lib/settings";

/** Auth + per-user rate limit shared by every AI endpoint. Returns the client or an error response. */
export async function guardAi(request: Request, tier: Extract<Tier, "ai" | "aiChat" | "aiReceipt"> = "ai") {
  const csrf = assertSameOrigin(request);
  if (csrf) return { error: csrf };
  const settings = await getSettings();
  if (!(tier === "aiReceipt" ? settings.features.receipt_scan : settings.features.ai)) {
    return { error: NextResponse.json({ error: "feature_disabled" }, { status: 503 }) };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  if (!env().AI_STUB && !(await getAiKey(supabase))) return { error: NextResponse.json({ error: "not_configured" }, { status: 503 }) };
  const cap = tier === "ai" ? settings.ai_limits.insights_per_hour : tier === "aiChat" ? settings.ai_limits.chat_per_hour : settings.ai_limits.receipt_per_hour;
  const limited = await rateLimit(tier, user.id, cap);
  if (!limited.ok) return { error: tooManyRequests(limited.retryAfter) as NextResponse };
  return { supabase, user };
}

export const localeFrom = (cookie: string | undefined) => localeSchema.catch("en").parse(cookie);

export const aiErrorResponse = (e: unknown) => {
  const code = (e as { code?: string })?.code;
  const status = code === "not_configured" ? 503 : code === "rate_limited" ? 429 : code === "refused" ? 422 : 502;
  return NextResponse.json({ error: code ?? "upstream" }, { status });
};
