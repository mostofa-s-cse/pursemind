import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toPublicJob } from "./public";
import { jobPayloadSchemas } from "./schemas";

const ID = "123e4567-e89b-42d3-a456-426614174000";
const base = { id: ID, type: "ai.insight", status: "queued", result: null, error: null, attempts: 0 };

describe("public job view", () => {
  it("shows status only while a job is in progress", () => {
    for (const status of ["queued", "running"]) {
      const j = toPublicJob({ ...base, status, result: { secret: 1 }, error: "internal stack" });
      assert.deepEqual(j, { id: ID, type: "ai.insight", status, attempts: 0 });
    }
  });
  it("includes the result only on success", () => {
    assert.deepEqual(toPublicJob({ ...base, status: "succeeded", result: { id: ID } })?.result, { id: ID });
  });
  it("exposes vetted error codes and hides raw error text", () => {
    assert.equal(toPublicJob({ ...base, status: "failed", error: "not_enough_data" })?.errorCode, "not_enough_data");
    assert.equal(toPublicJob({ ...base, status: "failed", error: "invalid payload: password=hunter2 at /srv/app.ts:12" })?.errorCode, "failed");
    assert.equal("error" in (toPublicJob({ ...base, status: "failed", error: "x" }) ?? {}), false);
  });
  it("rejects malformed rows", () => {
    assert.equal(toPublicJob(null), null);
    assert.equal(toPublicJob({ ...base, id: "nope" }), null);
    assert.equal(toPublicJob({ ...base, status: "weird" }), null);
  });
});

describe("job payload schemas", () => {
  it("are strict: unknown keys and bad values are rejected", () => {
    assert.equal(jobPayloadSchemas["notifications.sync"].safeParse({}).success, true);
    assert.equal(jobPayloadSchemas["notifications.sync"].safeParse({ x: 1 }).success, false);
    assert.equal(jobPayloadSchemas["notifications.sync"].safeParse({ locale: "bn" }).success, true);
    assert.equal(jobPayloadSchemas["notifications.sync"].safeParse({ locale: "fr" }).success, false);
    assert.equal(jobPayloadSchemas["ai.insight"].safeParse({ kind: "forecast", locale: "bn" }).success, true);
    assert.equal(jobPayloadSchemas["ai.insight"].safeParse({ kind: "forecast", locale: "fr" }).success, false);
    assert.equal(jobPayloadSchemas["ai.insight"].safeParse({ kind: "steal", locale: "en" }).success, false);
    assert.equal(jobPayloadSchemas["export.report"].safeParse({ format: "csv", from: "2026-01-01", to: "2026-02-30" }).success, false);
    assert.equal(jobPayloadSchemas["restore.backup"].safeParse({ path: "../../etc/passwd" }).success, false);
    assert.equal(jobPayloadSchemas["restore.backup"].safeParse({ path: `${ID}/${ID}.json` }).success, true);
  });
});
