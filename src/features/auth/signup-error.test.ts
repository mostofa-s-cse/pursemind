import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { signUpErrorKey } from "./signup-error";

describe("signUpErrorKey", () => {
  it("only calls an address invalid when the server says so", () => {
    assert.equal(signUpErrorKey({ code: "email_address_invalid" }), "errors.invalidEmail");
    assert.equal(signUpErrorKey({ message: "Unable to validate email address: invalid format" }), "errors.invalidEmail");
  });
  it("tells a taken address apart", () => {
    assert.equal(signUpErrorKey({ code: "user_already_exists" }), "errors.emailTaken");
    assert.equal(signUpErrorKey({ message: "User already registered" }), "errors.emailTaken");
  });
  it("does not blame the address when the confirmation email cannot be sent", () => {
    assert.equal(signUpErrorKey({ code: "email_address_not_authorized" }), "errors.emailSendFailed");
    assert.equal(signUpErrorKey({ message: "Error sending confirmation email" }), "errors.emailSendFailed");
  });
  it("keeps blocked addresses (refused by the database guard) as not allowed", () => {
    assert.equal(signUpErrorKey({ code: "unexpected_failure", message: "Database error saving new user" }), "errors.signupNotAllowed");
  });
  it("maps rate limits, weak passwords and closed sign-ups", () => {
    assert.equal(signUpErrorKey({ code: "over_email_send_rate_limit" }), "errors.rateLimited");
    assert.equal(signUpErrorKey({ status: 429 }), "errors.rateLimited");
    assert.equal(signUpErrorKey({ code: "weak_password" }), "errors.weakPassword");
    assert.equal(signUpErrorKey({ code: "signup_disabled" }), "errors.signupClosed");
  });
  it("falls back to a generic message", () => assert.equal(signUpErrorKey({ message: "boom" }), "errors.generic"));
});
