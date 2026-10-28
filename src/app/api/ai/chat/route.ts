import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { askClaude, FINANCE_SYSTEM } from "@/lib/ai/claude";
import { buildFinancialContext } from "@/lib/ai/context";
import { aiErrorResponse, guardAi, localeFrom } from "@/lib/ai/guard";

export const runtime = "nodejs";
export const maxDuration = 120;

const body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(1500) }))
    .min(1)
    .max(12),
});

export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const guard = await guardAi(request, "aiChat");
  if (guard.error) return guard.error;

  const locale = localeFrom(request.cookies.get("i18next")?.value);
  try {
    const ctx = await buildFinancialContext();
    const [first, ...rest] = parsed.data.messages;
    // The data block goes in the first user turn so the history stays a stable prefix.
    const messages = [
      { role: first.role, content: `<financial_data>\n${JSON.stringify(ctx)}\n</financial_data>\n\n${first.content}` },
      ...rest,
    ] as { role: "user" | "assistant"; content: string }[];

    const content = await askClaude({ system: FINANCE_SYSTEM(locale), messages, maxTokens: 2000, effort: "low" });
    return NextResponse.json({ content });
  } catch (e) {
    return aiErrorResponse(e);
  }
}
