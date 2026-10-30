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
4. **Multi-factor authentication** (done 2026-10-30)
   - [x] TOTP (authenticator app) turned on in `supabase/config.toml` (`[auth.mfa.totp]`; must also be enabled in the
         production project's Auth settings). Enrol from Settings → Security (QR + manual key, confirmed by the first code);
         turn off only from a session that already passed a code (aal2)
   - [x] Sign-in asks for the code at `/login/mfa`; until then the proxy sends every private page there (`aal1` with an
         `aal2` factor). All MFA actions share the `mfa` rate-limit tier (6 per 5 minutes per user). Events
         `mfa_enabled` / `mfa_disabled` / `mfa_verified` in the security log (migration 019)
   - [x] Required for staff in three layers: admin pages send staff without MFA to Settings, admin actions refuse, and
         the database refuses: `is_admin()` / `is_support()` need an `aal2` JWT (migration 020), so a stolen admin
         password used straight against the API gets nothing. Staff cannot turn MFA off
   - [x] Browser-checked: enrol, sign in with wrong/right code, private and admin pages blocked before the code,
         rate limit after repeated wrong codes. SQL: `admin.test.sql` +3 checks (aal1 admin refused)
5. **Data retention**
   - [ ] Written retention periods (security log, admin audit, exports, imports, deleted accounts) and scheduled jobs that apply them
8. **Injection and abuse** (reviewed 2026-10-30)
   - [x] No SQL is built from user input anywhere: the app uses Supabase query builders and RPCs (bound parameters);
         SQL functions use plpgsql parameters, and the only `execute format` is in a migration over a fixed list
   - [x] The few PostgREST filter strings that include input (`.or(...)`) take only validated UUIDs/dates/cursors, or
         search text through `searchTerm()` (`src/lib/security/postgrest.ts`, allow-list, tested with injection payloads)
   - [x] Rate limits: global per IP, sign-in/sign-up per IP and per account, password reset, per-user writes, AI,
         export, restore, admin, and now MFA. In production these need Upstash (task 6), or they are per-instance only

6. **Operations** (needs accounts from the owner)
   - [ ] Production Turnstile and Upstash keys set
   - [ ] Supabase point-in-time recovery on, restore tested once
   - [ ] Error tracking and alerts (failed sign-in spikes, 5xx rate)
   - [ ] Secret rotation runbook (service-role key, AI key)
   - [ ] Incident response plan with a notification deadline
7. **Testing**
   - [ ] OWASP ASVS level 1 self-review; external penetration test before public launch
