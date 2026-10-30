import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { avatarExtension, squareCrop } from "./square";

describe("squareCrop", () => {
  it("cuts the centered square from a landscape and a portrait image", () => {
    assert.deepEqual(squareCrop(1600, 900), { sx: 350, sy: 0, side: 900 });
    assert.deepEqual(squareCrop(900, 1600), { sx: 0, sy: 350, side: 900 });
  });
  it("leaves a square image alone", () => {
    assert.deepEqual(squareCrop(500, 500), { sx: 0, sy: 0, side: 500 });
  });
});

describe("avatarExtension", () => {
  it("matches the bucket's allowed names", () => {
    assert.equal(avatarExtension("image/webp"), "webp");
    assert.equal(avatarExtension("image/png"), "png");
    assert.equal(avatarExtension("image/jpeg"), "jpg");
  });
});
