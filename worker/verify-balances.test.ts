import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareBalances, parseSnapshot } from "./verify-balances";

describe("parseSnapshot", () => {
  it("reads account_id,balance,tx_count rows and skips the header", () => {
    const rows = parseSnapshot("account_id,balance,tx_count\na1,1240.40,3\na2,-5,0\n");
    assert.deepEqual(rows, [{ accountId: "a1", paisa: 124040, txCount: 3 }, { accountId: "a2", paisa: -500, txCount: 0 }]);
  });
  it("rejects an empty snapshot: a check against nothing proves nothing", () => {
    assert.throws(() => parseSnapshot("account_id,balance,tx_count\n"), /empty/);
    assert.throws(() => parseSnapshot(""), /empty/);
  });
  it("rejects a malformed line instead of skipping it", () => {
    assert.throws(() => parseSnapshot("account_id,balance,tx_count\na1,notanumber,3\n"), /line 2/);
  });
});

describe("compareBalances", () => {
  const expected = [{ accountId: "a1", paisa: 124040, txCount: 3 }, { accountId: "a2", paisa: 0, txCount: 0 }];
  it("passes when every account matches to the paisa and in transaction count", () => {
    const actual = new Map([["a1", { paisa: 124040, txCount: 3 }], ["a2", { paisa: 0, txCount: 0 }]]);
    assert.deepEqual(compareBalances(expected, actual), []);
  });
  it("reports a wrong balance, a wrong count, and an account that vanished", () => {
    const actual = new Map([["a1", { paisa: 124041, txCount: 2 }]]);
    const problems = compareBalances(expected, actual);
    assert.equal(problems.length, 3);
    assert.ok(problems.some((p) => /a1.*balance/.test(p)));
    assert.ok(problems.some((p) => /a1.*transactions/.test(p)));
    assert.ok(problems.some((p) => /a2.*missing/.test(p)));
  });
});
