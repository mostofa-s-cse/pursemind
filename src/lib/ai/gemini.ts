/**
 * Google Gemini (AI Studio keys) over plain REST, so no extra package is needed. Pure request and response helpers
 * live here so they can be tested without a network; `callGemini` is the only function that fetches.
 */
/** The model used when none is set. A "lite" model: for short finance answers it is many times faster than the full ones. */
export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";

type AiBlock = { type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: string; data: string } };
export type AiMessage = { role: "user" | "assistant"; content: string | AiBlock[] };

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

/**
 * Gemini 3 models think by default ("medium" on 3.8 Flash), which adds tens of seconds to a plain answer. For a quick
 * reply ask for "low". Older models (2.5) do not accept `thinkingLevel`, so it is only sent to Gemini 3 and later.
 */
export const thinkingFor = (model: string | undefined, effort: "low" | "medium" | "high" | undefined) =>
  effort === "low" && model && /^gemini-(?:[3-9]|\d{2,})/.test(model) ? { thinkingConfig: { thinkingLevel: "low" as const } } : {};

export function toGeminiRequest(input: { system: string; messages: AiMessage[]; maxTokens: number; schema?: Record<string, unknown>; model?: string; effort?: "low" | "medium" | "high" }) {
  const contents = input.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: (typeof m.content === "string" ? [{ text: m.content }] : m.content.map((b): Part => (b.type === "text" ? { text: b.text } : { inlineData: { mimeType: b.source.media_type, data: b.source.data } }))),
  }));
  return {
    systemInstruction: { parts: [{ text: input.system }] },
    contents,
    generationConfig: {
      // Gemini 2.5 counts its thinking tokens inside the output limit, so the limit is generous: a tight one returns nothing.
      maxOutputTokens: Math.min(input.maxTokens * 4, 8192),
      ...thinkingFor(input.model, input.effort),
      ...(input.schema ? { responseMimeType: "application/json", responseJsonSchema: input.schema } : {}),
    },
  };
}

export type GeminiResult = { ok: true; text: string } | { ok: false; code: "refused" | "empty" };

export function readGeminiResponse(body: unknown): GeminiResult {
  const b = body as { promptFeedback?: { blockReason?: string }; candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  if (b?.promptFeedback?.blockReason) return { ok: false, code: "refused" };
  const c = b?.candidates?.[0];
  if (c?.finishReason === "SAFETY" || c?.finishReason === "PROHIBITED_CONTENT" || c?.finishReason === "BLOCKLIST") return { ok: false, code: "refused" };
  const text = (c?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("\n")
    .trim();
  return text ? { ok: true, text } : { ok: false, code: "empty" };
}

export async function callGemini(key: string, model: string, request: ReturnType<typeof toGeminiRequest>): Promise<{ status: number; body: unknown }> {
  // The key goes in a header, never in the URL, so it cannot end up in logs.
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(110_000),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}
