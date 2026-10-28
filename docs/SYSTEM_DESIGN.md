# Hisabai: system design for scale and security

Status legend: `[x]` done, `[~]` in progress, `[ ]` planned. Keep this file honest; update it in the same commit as the work.

## Goals

- Survive many concurrent users without falling over. Under overload the app slows down gracefully and sheds load; it does not crash.
- One failing dependency (Claude API, Redis, worker) must not take the app down.
- A user can only ever see and change their own data. Abuse (credential stuffing, scraping, cost attacks on the AI) is throttled.
- Targets (to be proven by load test, Phase 4): ~10k users, ~500 concurrent, read p95 < 300 ms, dashboard p95 < 500 ms, 99.9% monthly availability for core reads and writes.

Non-goals for now: multi-region, read replicas, event sourcing. Revisit when a measured bottleneck needs them.

## Target architecture

```
Browser
  │  HTTPS
  ▼
CDN / WAF (Vercel edge or Cloudflare)        bot challenge (Turnstile) on auth forms
  │
  ▼
Next.js app (stateless, horizontally scaled)  proxy.ts: session gate, CSP nonce, per-IP rate limit
  │            │
  │            ├── Redis (Upstash)             rate limit counters, short-lived caches
  │            │
  │            └── enqueue job ──► Queue (pgmq in Postgres)
  ▼                                      │
Supabase Postgres (RLS, pooler, PITR)     ▼
  ▲   pg_cron (schedules)            Worker (Node container, concurrency-limited)
  └───────────────────────────────────── AI insights · exports · restore · recurring · notifications · cleanup
```

Rules of the design:

1. The web tier holds no state. All state is in Postgres or Redis, so adding instances adds capacity.
2. Anything slow, costly or bursty (AI, export, restore, bulk scans) runs as a queued job, never inside a user request.
3. Every external call has a timeout, a retry policy and a fallback.
4. The database enforces correctness (RLS, constraints, triggers, RPCs). The app layer is not trusted to.
5. No request path may do work proportional to the user's history. Reads use pre-aggregated tables.

## Rate limiting

Backend: Upstash Redis with a sliding window (`@upstash/ratelimit`). If Redis is not configured, development falls back to an in-memory limiter; production logs a loud warning because per-instance memory is not a real limit.

| Tier | Key | Limit | Applies to |
|---|---|---|---|
| `global` | IP | 300 / min | every request through `proxy.ts` |
| `auth` | IP | 20 / 10 min | login and signup submissions |
| `auth-account` | email hash | 8 / 15 min | login attempts for one email (credential stuffing) |
| `write` | user | 120 / min | server actions that mutate data |
| `ai` | user | 15 / hour (+ daily budget) | AI endpoints |
| `export` | user | 20 / hour | CSV, Excel, PDF export |
| `restore` | user | 5 / hour | backup restore |

Responses: HTTP 429 with `Retry-After`. Limiter failure (Redis down) fails open for reads and fails closed for auth, AI, export and restore.

## Security controls

- Perimeter: security headers (CSP with per-request nonce, HSTS, frame, referrer, permissions policies), Turnstile on login and signup.
- AuthN: Supabase Auth with strong password rules, email confirmation in production, "sign out everywhere", TOTP MFA (planned).
- AuthZ: RLS on every table, composite foreign keys for tenant isolation, table grants only to `authenticated`.
- Input: zod on every server action and route, body size caps, same-origin check on state-changing API routes, idempotency keys on money writes so double-clicks and retries never duplicate.
- Data: only the last 4 digits of account numbers are stored; receipts are private storage with signed URLs; backups exclude secrets.
- Audit: tamper-resistant `audit_log` written through a security-definer function with an event allowlist (login, password change, export, restore, backup download, sign out all).
- Supply chain: Dependabot, `pnpm audit` and secret scanning in CI.
- Secrets: server-only env vars; the service role key is used only by the worker, never by the web app.

Threats considered: credential stuffing, account enumeration, IDOR (mitigated by RLS + composite FKs), CSRF on route handlers, XSS (CSP, no raw HTML rendering), cost abuse of the AI (per-user budget + queue concurrency), large-payload DoS, formula injection in CSV (handled), malicious uploads (known gap: content sniffing is limited to bucket MIME rules until the worker validates file bytes).

## Data and performance

- `monthly_totals` (user, month, account, category, kind): maintained by triggers on `transactions`. Dashboard and reports read this instead of scanning transactions.
- Dashboard collapses to one or two RPCs.
- Cursor pagination for transactions; no exact `count` on hot paths.
- Idempotency: `client_request_id` unique per user on transactions and transfers.
- Per-user cache with tag invalidation after writes for expensive reads.
- Indexes reviewed with `EXPLAIN`; `pg_stat_statements` enabled; Supabase transaction pooler in production; PITR backups.

## Queue and workers

- Queue: Supabase Queues (pgmq). Schedules: pg_cron. Worker: one Node service (container) consuming with a fixed concurrency.
- `jobs` table mirrors state (`queued`, `running`, `succeeded`, `failed`) so the UI can poll and show progress and errors.
- Delivery is at-least-once, so every job is idempotent. Retries use exponential backoff; poison jobs go to a dead-letter queue and raise an alert.
- Load shedding: when the queue is deeper than a threshold, enqueue endpoints answer 503 with `Retry-After` instead of piling up.

Job catalogue:

| Job | Trigger | Notes |
|---|---|---|
| `recurring.tick` | cron every 10 min | creates due recurring transactions for all users, in batches |
| `notifications.sync` | cron every 15 min | budget, bill, debt and goal alerts |
| `ai.insight` | user request | per-user daily token budget; reuse result if the data hash is unchanged |
| `export.report` | user request | streams to Storage, returns a signed URL |
| `restore.backup` | user request | runs the atomic restore function, then notifies |
| `cleanup` | cron daily | old rate-limit rows, finished jobs, orphan receipts |

## Observability and operations

Structured logs with request ids, error tracking, queue depth and job latency alerts, `/api/health`, uptime checks, slow query review. CI runs lint, typecheck, build, i18n check, SQL tests (money rules and RLS isolation matrix) and end-to-end tests. A k6 load test is the acceptance gate for the targets above. A runbook covers common incidents.

## Decisions

| Decision | Choice | Why | Revisit when |
|---|---|---|---|
| Hosting | Vercel + Supabase cloud, Singapore region | closest region to Bangladesh, minimal ops | cost or compliance needs change |
| Rate limit store | Upstash Redis | serverless-friendly HTTP, atomic sliding window | request volume makes Redis cost matter |
| Queue | pgmq + Node worker | no new datastore, transactional enqueue with business writes | throughput exceeds what Postgres comfortably queues |
| Aggregation | trigger-maintained summary tables | O(1) dashboard reads, simple to reason about | write amplification shows up in profiles |
| Pagination | cursor | stable and fast on large tables | never for infinite lists |

## Delivery plan and status

### Phase 1: security and rate limiting (done, 2026-10-28)
- [x] Tiered rate limiter (`src/lib/security/rate-limit.ts`): Upstash Redis sliding window, in-memory fallback for dev. Global per-IP and per-user write limits run in `src/proxy.ts`; login also limits per account; AI, export and restore limit per user.
- [x] Security headers in `next.config.ts` (HSTS, nosniff, frame, referrer, permissions, COOP) and a per-request CSP in `src/proxy.ts` (`src/lib/security/csp.ts`).
- [x] Same-origin (Origin header) check on state-changing route handlers (`src/lib/security/origin.ts`).
- [x] Cloudflare Turnstile on login and signup, enforced only when `TURNSTILE_SECRET_KEY` is set.
- [x] `audit_log` table, written only through `write_audit()`; shown in Settings > Security.
- [x] Idempotency: `client_request_id` on transactions and transfers (unique per user); `create_transfer` is replay-safe.
- [x] Password rules (8+, upper, lower, digit) in zod and Supabase config; "sign out of all devices".
- [x] CI workflow (lint, typecheck, i18n check, build, `pnpm audit`) and Dependabot.
- [x] `/api/health` for uptime checks.

Verified: 20 login POSTs pass then 429 with `Retry-After`; CSP produces zero violations in dev and production builds; three replays of one transfer request change balances once; users cannot insert, update or delete audit rows or invent event types; Turnstile widget loads under the CSP and verification works against Cloudflare's test keys.

Known gaps carried forward: production needs real Upstash credentials (without them the limiter is per-instance memory); TOTP MFA is not built; uploaded receipt bytes are not content-sniffed (bucket MIME/size rules only); the old `check_rate_limit` SQL function and `rate_limits` table are now unused and should be dropped in a later migration; `style-src` allows `'unsafe-inline'` because UI libraries inject unnonced `<style>` tags (scripts stay strictly nonce-based).

### Phase 2: database scale
- [ ] `monthly_totals` with triggers and backfill
- [ ] Dashboard and reports on summary tables, RPC consolidation
- [ ] Cursor pagination
- [ ] Index and query-plan review

### Phase 3: queue and workers
- [ ] pgmq, `jobs` table, worker service
- [ ] Move recurring, notifications, AI, export, restore out of the request path
- [ ] Load shedding and dead-letter handling

### Phase 4: observability, tests, load
- [ ] Logging, error tracking, health check, alerts
- [ ] SQL tests (money rules, RLS matrix) and Playwright flows in CI
- [ ] k6 load test against the targets, tune, record results here

### Phase 5: production
- [ ] Supabase project, migrations, auth settings, email provider
- [ ] Vercel deploy, worker deploy, secrets, runbook
