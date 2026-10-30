/**
 * Maps a Supabase Auth sign-up failure to the message key shown to the person. Every failure used to read as
 * "Enter a valid email address", which hid real causes (the confirmation email could not be sent, a rate limit, a
 * weak password). Uses the error `code` first and falls back to the message text for older servers.
 */
export function signUpErrorKey(error: { code?: string; message?: string; status?: number }): string {
  const code = error.code ?? "";
  const message = error.message ?? "";
  if (code === "user_already_exists" || code === "email_exists" || /registered|already exists/i.test(message)) return "errors.emailTaken";
  if (code === "email_address_invalid" || /unable to validate email|email address .* is invalid/i.test(message)) return "errors.invalidEmail";
  // The sign-up guard in the database refuses blocked or not-allowed addresses with a "Database error" from the auth server.
  if (/database error|not allowed/i.test(message) && code !== "email_address_not_authorized") return "errors.signupNotAllowed";
  if (code === "weak_password") return "errors.weakPassword";
  if (code === "signup_disabled" || code === "email_provider_disabled") return "errors.signupClosed";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || error.status === 429) return "errors.rateLimited";
  // The sign-up itself worked but the confirmation email could not go out (SMTP not set up, or the built-in sender
  // only reaches the project team). Not the person's fault and not about their address.
  if (code === "email_address_not_authorized" || /sending (confirmation|recovery)? ?email|error sending|not authorized/i.test(message)) return "errors.emailSendFailed";
  return "errors.generic";
}
