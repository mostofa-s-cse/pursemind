import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { providerOf, readGeminiResponse, toGeminiRequest } from "./gemini";

describe("providerOf", () => {
  it("treats sk-ant- keys as Anthropic and everything else as Gemini", () => {
    assert.equal(providerOf("sk-ant-api03-abc"), "anthropic");
    assert.equal(providerOf("AQ.Ab8RN6Lc"), "gemini");
    assert.equal(providerOf("AIzaSyExample"), "gemini");
  });
});

describe("toGeminiRequest", () => {
  it("maps system, roles and plain text", () => {
    const r = toGeminiRequest({ system: "sys", messages: [{ role: "user", content: "hi" }, { role: "assistant", content: "hello" }], maxTokens: 2000 });
    assert.deepEqual(r.systemInstruction, { parts: [{ text: "sys" }] });
    assert.deepEqual(r.contents, [{ role: "user", parts: [{ text: "hi" }] }, { role: "model", parts: [{ text: "hello" }] }]);
    assert.equal(r.generationConfig.maxOutputTokens, 8000);
    assert.equal("responseMimeType" in r.generationConfig, false);
  });
  it("maps an image block and asks for JSON when there is a schema, capping the output limit", () => {
    const schema = { type: "object" };
    const r = toGeminiRequest({
      system: "s",
      messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/png", data: "AAAA" } }, { type: "text", text: "read it" }] }],
      maxTokens: 5000,
      schema,
    });
    assert.deepEqual(r.contents[0].parts, [{ inlineData: { mimeType: "image/png", data: "AAAA" } }, { text: "read it" }]);
    assert.equal(r.generationConfig.maxOutputTokens, 8192);
    assert.deepEqual(r.generationConfig, { maxOutputTokens: 8192, responseMimeType: "application/json", responseJsonSchema: schema });
  });
});

describe("readGeminiResponse", () => {
  const ok = (parts: object[], finishReason = "STOP") => ({ candidates: [{ finishReason, content: { parts } }] });
  it("joins text parts and skips thought parts", () => {
    assert.deepEqual(readGeminiResponse(ok([{ text: "thinking", thought: true }, { text: "a" }, { text: "b" }])), { ok: true, text: "a\nb" });
  });
  it("reports a blocked prompt or a safety stop as refused", () => {
    assert.deepEqual(readGeminiResponse({ promptFeedback: { blockReason: "SAFETY" } }), { ok: false, code: "refused" });
    assert.deepEqual(readGeminiResponse(ok([], "SAFETY")), { ok: false, code: "refused" });
  });
  it("reports no text as empty, whatever the body is", () => {
    assert.deepEqual(readGeminiResponse(ok([{ text: "  " }])), { ok: false, code: "empty" });
    assert.deepEqual(readGeminiResponse(null), { ok: false, code: "empty" });
    assert.deepEqual(readGeminiResponse({}), { ok: false, code: "empty" });
  });
});
