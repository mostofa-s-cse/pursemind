import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { askAi, FINANCE_SYSTEM } from "@/lib/ai/model";
import { buildFinancialContext } from "@/lib/ai/context";
import { aiErrorResponse, guardAi, localeFrom } from "@/lib/ai/guard";
import { getChatMessages, saveExchange } from "@/lib/data/ai-chats";

export const runtime = "nodejs";
export const maxDuration = 120;

const body = z.object({
  chatId: z.uuid().optional(),
  message: z.string().trim().min(1).max(1500),
});

/** How many earlier messages go to the model with a new question. */
const HISTORY = 10;

export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const guard = await guardAi(request, "aiChat");
  if (guard.error) return guard.error;

  const { chatId, message } = parsed.data;
  const locale = localeFrom(request.cookies.get("i18next")?.value);
  try {
    // The earlier turns come from the saved chat, not from the browser, so a tampered history cannot be injected.
    let history: { role: "user" | "assistant"; content: string }[] = [];
    if (chatId) {
      const saved = await getChatMessages(chatId, HISTORY);
      if (!saved) return NextResponse.json({ error: "not_found" }, { status: 404 });
      history = saved.map((m) => ({ role: m.role, content: m.content }));
    }
    const turns = [...history, { role: "user" as const, content: message }];

    const ctx = await buildFinancialContext();
    const [first, ...rest] = turns;
    // The data block goes in the first user turn so the history stays a stable prefix.
    const messages = [{ role: first.role, content: `<financial_data>\n${JSON.stringify(ctx)}\n</financial_data>\n\n${first.content}` }, ...rest] as { role: "user" | "assistant"; content: string }[];

    const content = await askAi({ system: FINANCE_SYSTEM(locale), messages, maxTokens: 2000, effort: "low" });

    // Saved only after the model answered. If saving fails the answer is still shown, but not kept.
    try {
      const saved = await saveExchange({ chatId, question: message, answer: content });
      if (!saved) return NextResponse.json({ error: "not_found" }, { status: 404 });
      return NextResponse.json({ content, chatId: saved.chatId, title: saved.title, updatedAt: saved.updatedAt });
    } catch (error) {
      console.error("[ai-chat] could not save the chat", error instanceof Error ? error.name : error);
      return NextResponse.json({ content, saved: false });
    }
  } catch (e) {
    return aiErrorResponse(e);
  }
}
