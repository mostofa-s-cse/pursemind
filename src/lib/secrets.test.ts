import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { decryptSecret, encryptSecret, isMasterKey } from "./secrets";

const key = randomBytes(32).toString("base64");
const other = randomBytes(32).toString("base64");

describe("secrets", () => {
  it("round-trips and never contains the plain text", () => {
    const blob = encryptSecret("sk-ant-api03-very-secret", "anthropic_api_key", key);
    assert.ok(blob.startsWith("v1."));
    assert.ok(!blob.includes("very-secret"));
    assert.equal(decryptSecret(blob, "anthropic_api_key", key), "sk-ant-api03-very-secret");
  });
  it("uses a fresh nonce each time", () => {
    assert.notEqual(encryptSecret("same", "n", key), encryptSecret("same", "n", key));
  });
  it("refuses another key, another name, a changed blob and junk", () => {
    const blob = encryptSecret("value-value", "anthropic_api_key", key);
    assert.equal(decryptSecret(blob, "anthropic_api_key", other), null);
    assert.equal(decryptSecret(blob, "other_name", key), null);
    const [v, iv, tag, data] = blob.split(".");
    assert.equal(decryptSecret([v, iv, tag, data.slice(0, -2) + (data.endsWith("AA") ? "BB" : "AA")].join("."), "anthropic_api_key", key), null);
    assert.equal(decryptSecret("garbage", "anthropic_api_key", key), null);
    assert.equal(decryptSecret("", "anthropic_api_key", key), null);
  });
  it("accepts only a 32-byte base64 master key", () => {
    assert.ok(isMasterKey(key));
    assert.ok(!isMasterKey("short"));
    assert.ok(!isMasterKey(randomBytes(16).toString("base64")));
    assert.throws(() => encryptSecret("x", "n", "short"));
  });
});
