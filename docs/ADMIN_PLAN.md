# Admin role: plan and status

Status: **Phases 1 and 2 done; phase 3 built, browser verification open (2026-10-30)**. The database, the settings reader, all enforcement and the `/admin/settings` screen are committed; what is left is clicking through every enforcement path in a browser (see "Resume here" below). The two email actions in phase 2 are still open. Decisions below are the defaults being built. Update the checkboxes here whenever a piece ships, and mirror the summary in `docs/PROJECT_STATUS.md`.

## Goal

An `admin` who runs the application (users, platform settings, operations) without handing those powers to everyone. A `support` role gets a read-mostly subset. Regular users get none of it.

## Ground rules

- Role lives in the database (`profiles.role`: `user` | `support` | `admin`, default `user`). Never trust `user_metadata`; users can edit it.
- Users cannot change their own role: `revoke update (role)` from `authenticated` plus a guard trigger. Changes only through `admin_set_role()`, which refuses self-changes and demoting the last admin.
- First admin comes from a script (`pnpm admin:grant <email>`, service role, run by the owner), never from a sign-up path.
- **Admins cannot read users' financial data** (transactions, balances, notes, receipts). Admin functions return metadata and aggregates only. No impersonation. State this in the Privacy Policy.
- The service-role key stays out of the web app. Privileged actions are `SECURITY DEFINER` SQL functions (suspend, revoke sessions, settings) or worker jobs (`admin.*` job types: delete user, send email).
- Every `admin_*` function checks `is_admin()` / `is_support()` inside, has `search_path = ''`, and revokes execute from `public, anon` (trap 19).
- Non-admins get a 404 on `/admin` and `/api/admin`, not a 403.
- Every admin action is validated with zod, same-origin checked, rate limited (new tier `admin`) and written to `admin_audit_log` (insert only, no update/delete grants).
- Dangerous actions (delete user, change role, change settings) ask for the admin's password again. TOTP MFA is mandatory for admins before production.

## Capabilities

**Users:** search/list (email, name, sign-up, last sign-in, language, status, counts, storage size); suspend/unsuspend with reason (cuts all sessions); force sign-out; resend confirmation; trigger password reset email; change role; delete user (via the `account.delete` job).

**Platform settings** (`app_settings`, each key zod-validated, cached 30-60 s):
sign-up policy (open / invite-only / email-domain allowlist), maintenance mode (read-only + banner), feature switches (AI, export, restore, receipt scan), AI model and per-user caps (overrides `TIERS`), announcement banner (en/bn), blocked emails/IPs.

**Operations:** job queue (depth, failed, retry/cancel, worker heartbeat), health and pg_cron last runs, AI usage (`ai_usage`: requests, tokens, per day/user, monthly cap alert), run storage cleanup.

**Security:** global audit log viewer (filter by event/user/IP), failed-login spikes, rate-limit hits, admin action log.

**Support/content:** look up a user by email (no financial data), broadcast notification.

**Analytics (aggregate only):** sign-ups/day, active users, feature use, exports, storage.

`support` can: read users, send reset email, force sign-out, read audit. It cannot: change settings, roles, or delete users.

## Phases

1. **Foundation** (done)
   - [x] migration 013: `profiles.role`, `suspended_at/reason`, `admin_audit_log`, `is_admin()`/`is_support()`, `admin_set_role()`, `admin_overview()`, `admin_grant_cli()`. API roles lose insert/delete on `profiles` and may update only ordinary columns; a guard trigger is the second wall
   - [x] `requireSupport()` / `requireAdmin()` guards (404 for others, role read from the DB on every request). No role check in the proxy: it has no DB access, so pages and actions guard themselves
   - [x] `pnpm admin:grant <email> [--support|--revoke]` (service role, calls `admin_grant_cli`; the service role has no direct table access)
   - [x] admin shell at `/admin` (sidebar grows with each phase; only Overview exists) with counts and recent admin activity; "Admin" entry in the user menu for support/admin
   - [x] SQL tests (`admin.test.sql`, 37 checks): self-promotion, delete/insert of profile, `admin_*` denied to users and anon, support read-only, audit rows, suspended or demoted admins lose powers, guard trigger, bootstrap function; RLS matrix extended to the new table
   - [x] unit tests for role helpers (`src/lib/admin/roles.test.ts`) and a new rate tier `admin`
2. **Users** (done except emails)
   - [x] migration 014: `admin_list_users` (keyset pagination, literal LIKE search, limit clamp), `admin_get_user` (counts, file size, last 15 security events, session count; logs `user_viewed`), `admin_suspend_user` (reason required; sets `banned_until`, ends sessions; refuses self and admins), `admin_unsuspend_user`, `admin_force_signout` (support or admin), `admin_delete_user` (queues the user's own `account.delete` job, deduplicated)
   - [x] `/admin/users` (search, "older users" paging) and `/admin/users/[id]` (account, usage counts, actions, security events). Support sees only "Sign out everywhere"
   - [x] role change and delete ask for the admin's password again (delete also needs the target's email typed); shared `verifyPassword` in `src/lib/security/reauth.ts`
   - [x] `admin-users.test.sql` (29 checks) and `schemas.test.ts`; verified in a browser: suspend kicks the user out at once and blocks sign-in, lifting works, wrong password refused, role change, sign-out, support restrictions, delete via the worker
   - [ ] send password-reset / resend-confirmation email for a user. Blocked on cross-device links: our reset link uses PKCE, so it only works in the browser that requested it. Fix first: switch the recovery and confirmation emails to the `token_hash` flow (custom templates in `supabase/config.toml` + an `/auth/confirm` route using `verifyOtp`), which also fixes "open the reset link on my phone" for everyone
3. **Platform settings** (built; browser verification open)
   - [x] migration 015: `app_settings` (admin-only table, six keys: `signup_policy`, `maintenance`, `features`, `ai_limits`, `announcement`, `blocklist`), `public_settings()` (non-secret effective values, callable by anon), `signup_check(email)` (`ok` / `closed` / `not_allowed`), `admin_get_settings()`, `admin_set_setting()` (validates sign-up and blocklist entries in SQL, logs changes; the blocklist is never logged in full), and a `before insert` trigger on `auth.users` that enforces sign-up rules even when someone calls the public auth endpoint directly
   - [x] `admin-settings.test.sql` (18 checks); `queue.test.sql` allowlist of anon-executable functions now includes `public_settings` and `signup_check`
   - [x] `src/lib/settings` (`schema.ts` pure + `index.ts` cached reader, 30 s TTL, cookie-less, falls back to last known/defaults) with unit tests (`schema.test.ts`)
   - [x] enforcement wired: sign-up action pre-check plus DB trigger (`errors.signupClosed` / `errors.signupNotAllowed`); feature switches in `guardAi` (ai, receipt_scan), `/api/export`, `/api/restore` (503 `feature_disabled`, translated in the UIs); AI hourly caps via `rateLimit(tier, id, override)`; model override via `currentModel()` (web and worker); site banner (`SiteBanner` in the root layout); maintenance read-only gate in `src/proxy.ts` (503 for signed-in non-staff writes, exempt paths in `MAINTENANCE_EXEMPT`)
   - [x] admin screen `/admin/settings` (admin only, "Settings" in `admin-nav.tsx` with `adminOnly: true`): one card per key, each with its own "Your password" and Save, last-changed time and short user id
   - [x] zod form schemas and `saveSetting` server action, unit-tested in `settings-schemas.test.ts` (pure schemas in `src/features/admin/settings-schemas.ts` with unit tests: text areas to lists via `parseList`, check `isDomain`/`isEmailAddress`, blank AI caps become unset; action = `adminContext("admin")` + `reauthenticate` + `rpc("admin_set_setting")` + `invalidateSettings()` + `revalidatePath("/", "layout")`)
   - [ ] **browser verification** of every enforcement path. Done so far (2026-10-30): `/admin/settings` saves (wrong password refused, announcement banner appears in the app, change lands in the audit log). Still to click: close sign-ups and try the UI and `POST /auth/v1/signup` directly; domains mode; blocklist; switch off AI/export/restore/receipt scan; lower an AI cap; change the model; announcement and maintenance banners (en/bn); maintenance blocks a normal user's write and still lets an admin work
   - [ ] confirm how GoTrue reports the trigger's exception (we map `/database error|not allowed/i` to `errors.signupNotAllowed`)

### Resume here (phase 3)
The screen and action are built and unit-tested but have never been run in a browser: the session that wrote them had no Docker or Supabase CLI.
1. Start the local stack (`supabase start`, migrations 001-015, `.env.local`), then `pnpm build && pnpm start`.
2. Run the browser checklist above (also open `/admin/settings` itself: save each card, wrong password, bad domain, blank AI caps), then tick the boxes, update `docs/PROJECT_STATUS.md`, commit, push `dev`, sync `main`.

Known limits to mention in the UI/docs: sign-ups set to `closed` also block users created through the auth admin API (the trigger cannot tell them apart), so open them briefly to add someone; the maintenance gate blocks every signed-in write including sign-out (server actions share a URL), so users simply close the tab; IP blocklist is not built (email and domain only).

4. **Operations**
   - [ ] jobs dashboard, health/cron view
   - [ ] `ai_usage` table and view, monthly cap alert
   - [x] audit log viewer at `/admin/audit` (support and admin; filter by action or by user as actor or target, keyset paging; `user_viewed` rows hidden unless chosen). Reads the table directly under its RLS policy, no migration. Typechecked and unit-tested for its filters only, not yet opened in a browser
5. **Hardening**
   - [ ] TOTP MFA required for admins, shorter admin session
   - [ ] broadcast notifications, aggregate analytics
   - [ ] `support` role
   - [ ] docs and Privacy Policy updated

## Open decisions (defaults are what gets built if not changed)

1. Scope for now: phases 1-3. *(default)*
2. Admin cannot see financial data. *(default: yes)*
3. Admin UI language: English only at first. *(default)*
4. Sign-up policy default: open. *(default)*
5. `support` role: later, phase 5. *(default)*
6. First admin email: **needed from the owner**.

## Tests to add

- SQL: user updates own `role` -> denied; user calls `admin_*` -> denied; support cannot delete or change settings; last admin cannot be demoted; admin cannot change own role.
- Unit: settings schemas, role guard.
- Browser: non-admin gets 404 on `/admin`; admin can sign in and see the shell.
