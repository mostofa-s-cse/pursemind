# Security and legal readiness: plan and status

Status: **started 2026-10-30**. Goal: before launch, the app is actually secure (so there is little to claim for) and the
Terms and Privacy Policy say clearly what Hisabai is and is not responsible for. A disclaimer cannot excuse our own
negligence, so both halves are needed. Everything legal here is a draft for a Bangladeshi lawyer to review; no law
names are asserted in this file on purpose.

Update the checkboxes as pieces ship and mirror the summary in `docs/PROJECT_STATUS.md`.

## Already in place (before this plan)

- Row level security on every table; `anon` and `service_role` hold no table privileges (migrations 012, 017).
- No bank passwords, PINs or OTPs are ever asked for or stored; no bank or wallet connection.
- Turnstile bot check and rate limits on sign-in/sign-up; password re-check for sensitive actions; admin audit log;
  user security log; "sign out of all devices".
- zod validation on every input; CSP, HSTS and other security headers; AI key server-only.
- Users can export, back up and delete their account themselves.
- `pnpm audit --prod --audit-level=high` runs in CI.
- Receipt and transient storage buckets restrict size and file types.

## Tasks

1. **Recorded consent** (done 2026-10-30)
   - [x] Sign-up requires ticking "I agree to the Terms and Privacy Policy" (not just a sentence under the button)
   - [x] The accepted Terms/Privacy version and time are stored on the profile (`terms_version`, `terms_accepted_at`), set
         by the sign-up trigger from user metadata, never editable by the user afterwards
   - [x] When the Terms version changes, signed-in users are asked to accept the new version before continuing
   - [x] SQL test `terms.test.sql` (9 checks): version stored at sign-up, malformed ignored, user cannot write it, `accept_terms()` audited, anon refused. Browser-checked: gate cannot be dismissed, sign-up refuses an unticked box. The version lives in `src/lib/legal.ts` (`TERMS_VERSION`); raise it whenever the Terms or Privacy text changes
2. **Terms of Service draft** (lawyer review required before launch)
   - [ ] Hisabai is a record-keeping tool: not a bank, wallet, payment service or financial adviser; it holds and moves no money
   - [ ] User is responsible for the accuracy of what they enter and for keeping their password safe
   - [ ] AI output is information only, not financial, tax or legal advice, and can be wrong
   - [ ] Service provided "as is", no uptime guarantee; limitation of liability to the extent the law allows
   - [ ] Acceptable use, suspension and termination; governing law and venue (Bangladesh, to confirm); how changes are announced
   - [ ] Minimum age; trademarks of wallet providers belong to their owners
3. **Privacy Policy draft** (lawyer review required)
   - [ ] What is collected and why; processors (Supabase, Vercel, Anthropic only when AI is used, email provider)
   - [ ] Where data is stored and that it may leave Bangladesh; admins cannot see financial records
   - [ ] Retention periods; user rights (see, export, correct, delete); breach notification; contact; cookies used
4. **Multi-factor authentication**
   - [ ] TOTP enrolment and challenge for users (optional) in Settings
   - [ ] Required for admins: admin area refuses sessions without `aal2`
5. **Data retention**
   - [ ] Written retention periods (security log, admin audit, exports, imports, deleted accounts) and scheduled jobs that apply them
6. **Operations** (needs accounts from the owner)
   - [ ] Production Turnstile and Upstash keys set
   - [ ] Supabase point-in-time recovery on, restore tested once
   - [ ] Error tracking and alerts (failed sign-in spikes, 5xx rate)
   - [ ] Secret rotation runbook (service-role key, AI key)
   - [ ] Incident response plan with a notification deadline
7. **Testing**
   - [ ] OWASP ASVS level 1 self-review; external penetration test before public launch
