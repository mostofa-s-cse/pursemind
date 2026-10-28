# Admin role: plan and status

Status: **Phases 1 and 2 done (2026-10-28)**, phase 3 next (the two email actions in phase 2 are still open). Decisions below are the defaults being built. Update the checkboxes here whenever a piece ships, and mirror the summary in `docs/PROJECT_STATUS.md`.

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
3. **Platform settings**
   - [ ] `app_settings` table, zod schema per key, cached reader
   - [ ] enforce: sign-up policy, maintenance mode, feature switches, AI model/caps, banner
4. **Operations**
   - [ ] jobs dashboard, health/cron view
   - [ ] `ai_usage` table and view, monthly cap alert
   - [ ] audit log viewer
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
