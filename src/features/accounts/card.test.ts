import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatExpiry } from "./card";
import { accountSchema } from "./schemas";

const base = { name: "City Bank", type: "bank", openingBalance: "", color: "#10b981", icon: "landmark" };
const parse = (extra: Record<string, unknown>) => accountSchema.safeParse({ ...base, ...extra });

describe("formatExpiry", () => {
  it("adds the slash and keeps four digits", () => {
    assert.equal(formatExpiry("0929"), "09/29");
    assert.equal(formatExpiry("09/29"), "09/29");
    assert.equal(formatExpiry("0"), "0");
    assert.equal(formatExpiry("9"), "09");
    assert.equal(formatExpiry("09"), "09");
    assert.equal(formatExpiry("092"), "09/2");
    assert.equal(formatExpiry("092999"), "09/29");
  });
});

describe("account bank and card details", () => {
  it("are all optional", () => {
    const r = parse({});
    assert.equal(r.success, true);
    assert.equal(r.data?.bankName, null);
    assert.equal(r.data?.cardNumber, null);
    assert.equal(r.data?.accountNumber, null);
  });

  it("keeps only the last 4 digits of a card number", () => {
    assert.equal(parse({ cardNumber: "3434 4343 3443 44" }).data?.cardNumber, "4344");
    assert.equal(parse({ cardNumber: "34344343344344" }).data?.cardNumber, "4344");
    assert.equal(parse({ cardNumber: "1234" }).data?.cardNumber, "1234");
  });

  it("rejects a card number that is too short or has letters", () => {
    assert.equal(parse({ cardNumber: "123" }).success, false);
    assert.equal(parse({ cardNumber: "12ab5678" }).success, false);
  });

  it("checks the expiry month and format", () => {
    assert.equal(parse({ cardExpiry: "09/29" }).data?.cardExpiry, "09/29");
    for (const bad of ["13/29", "00/29", "9/29", "0929", "09/2029"]) assert.equal(parse({ cardExpiry: bad }).success, false, bad);
  });

  it("strips spaces and dashes from the account number and trims text", () => {
    const r = parse({ accountNumber: "2704-3312 17111", bankName: "  City Bank ", branchName: "PALLABI BRANCH", accountHolder: "MD. MOSTOFA SHAHID" });
    assert.equal(r.data?.accountNumber, "270433121711".concat("1"));
    assert.equal(r.data?.bankName, "City Bank");
  });

  it("limits card type to the known list", () => {
    assert.equal(parse({ cardType: "visa" }).data?.cardType, "visa");
    assert.equal(parse({ cardType: "" }).data?.cardType, null);
    assert.equal(parse({ cardType: "diners" }).success, false);
  });
});
