import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { collapseSplits, formatPaisa, seedSplits, sumPaisa, toPaisa } from "./split-math";

describe("split math", () => {
  it("sums in paisa so 0.1 + 0.2 is 0.3", () => {
    assert.equal(sumPaisa([{ amount: "0.1" }, { amount: "0.2" }]), 30);
    assert.equal(formatPaisa(30), "0.30");
  });
  it("reads Bangla digits and ignores junk", () => {
    assert.equal(toPaisa("১২.৫"), 1250);
    assert.equal(toPaisa("abc"), 0);
    assert.equal(toPaisa("-5"), 0);
  });
  it("seeds two rows from the single category and amount", () => {
    assert.deepEqual(seedSplits("cat-a", "300", "acc-a"), [
      { categoryId: "cat-a", accountId: "acc-a", amount: "300" },
      { categoryId: "", accountId: "acc-a", amount: "" },
    ]);
  });
  it("collapses to the first category and the sum", () => {
    assert.deepEqual(
      collapseSplits([
        { categoryId: "cat-a", accountId: "acc-a", amount: "300" },
        { categoryId: "cat-b", accountId: "acc-b", amount: "200.5" },
      ]),
      { categoryId: "cat-a", accountId: "acc-a", amount: "500.50" },
    );
    assert.deepEqual(collapseSplits([]), { categoryId: "", accountId: "", amount: "" });
  });
});
