import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readGeminiResponse, thinkingFor, toGeminiRequest } from "./gemini";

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

describe("thinkingFor", () => {
  it("asks Gemini 3 and later for low thinking when a quick answer is wanted", () => {
    assert.deepEqual(thinkingFor("gemini-3.8-flash", "low"), { thinkingConfig: { thinkingLevel: "low" } });
    assert.deepEqual(thinkingFor("gemini-3-flash-preview", "low"), { thinkingConfig: { thinkingLevel: "low" } });
  });
  it("leaves older models and other efforts alone", () => {
    assert.deepEqual(thinkingFor("gemini-2.5-flash", "low"), {});
    assert.deepEqual(thinkingFor("gemini-3.8-flash", "medium"), {});
    assert.deepEqual(thinkingFor("gemini-3.8-flash", undefined), {});
    assert.deepEqual(thinkingFor(undefined, "low"), {});
  });
  it("is put into the request", () => {
    const r = toGeminiRequest({ system: "s", messages: [{ role: "user", content: "hi" }], maxTokens: 100, model: "gemini-3.8-flash", effort: "low" });
    assert.deepEqual((r.generationConfig as Record<string, unknown>).thinkingConfig, { thinkingLevel: "low" });
  });
});
