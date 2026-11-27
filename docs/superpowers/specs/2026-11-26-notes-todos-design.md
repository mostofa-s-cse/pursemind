# Notes and Todos: design

Status: draft for owner approval. Date: 2026-11-26. Owner decisions are marked **(owner)**; everything else is the author's call and can be changed.

## Intent and why

PurseMind users keep small bits of life next to their money: a shopping list, "ask bhai about the loan", an idea for a budget. Today they leave the app for Apple Notes. **(owner)** Add a **Notes** feature that feels like Apple Notes (folders, pinned notes, search, rich text, checklists inside a note) and a **Todos** feature whose items have due dates that show on the financial calendar and raise notifications.

- Notes are personal and private. They have nothing to do with transactions.
- Todos are small tasks with an optional due date, tied into the existing calendar and notification system.

## Goals

1. `/notes`: folder list, note list (pinned first, newest edited next), editor. Autosave. Search across title and body. Rich text: headings, bold, italic, bullet and numbered lists, checklist (tick strikes the line through).
2. `/todos`: add, edit, tick, delete; optional due date; groups Overdue / Today / Upcoming / No date / Done.
3. Calendar: days with open todos show a marker; the day panel lists that day's todos, lets the user tick one and add one with the date prefilled.
4. Notifications: a todo due today or overdue produces one notification (same bell, same language handling as bills and debts).
5. Same shell, light and dark, English and Bangla, 360 px to desktop, loading skeletons, no horizontal overflow.
6. Notes and todos are included in backup and restore, and are removed with the account.

## Non-goals

Sharing or collaboration, attachments or images in notes, tags, offline editing, real-time sync between devices, AI features over notes, import from Apple Notes or Markdown, recurring todos, subtasks, time-of-day reminders or push notifications, notes linked to transactions or debts, a dashboard widget.

## Anti-goals (failure even if it works)

- Note text readable in a database dump or in the AI context.
- Todos and notes blurring into one thing (a checklist inside a note is note content; a todo is a todo).
- A heavy editor that makes the phone layout slow or breaks the bundle size of the other pages (load the editor only on `/notes`).
- A silent lost edit (autosave failing without telling the user).

## Constraints from the project (read before building)

- Next.js 16 with breaking changes: read the relevant guide in `node_modules/next/dist/docs/` before writing routes or actions (see `AGENTS.md`).
- Feature layout: `src/features/<name>/{schemas.ts, actions.ts, client UI}`, reads in `src/lib/data/`, server actions take `unknown`, parse with zod, return `ActionResult`, wrap client calls in `guard()`, call `revalidatePath("/", "layout")` after writes.
- Every new table: RLS `user_id = auth.uid()`, explicit grants to `authenticated` only, no `anon`/`service_role` access, `revoke execute ... from public, anon` on any new function, and the rls test (`supabase/tests/rls.test.sql`) must keep passing (traps 1, 19, 30, 33, 38).
- Triggers on user-owned tables must be `SECURITY DEFINER` (trap 26), account deletion test must still pass.
- Dates use Dhaka time (`lib/dates.ts`, week starts Saturday).
- shadcn here is Base UI, not Radix: `render={<Link/>}` not `asChild` (trap 3).
- i18n: new keys in both `en` and `bn`; `node scripts/check-i18n.mjs` must pass.
- Migrations are numbered after `20261122000037`; regenerate `src/types/database.ts` after.
- Dev tooling: use the `ctx7` CLI for Tiptap docs (user rule), not memory.

## Approaches considered

| | What | Trade-off |
|---|---|---|
| **A (chosen)** | `notes` (+ `note_folders`) and a separate `todos` table | Two tables, but notes stay private and encrypted while todos are readable by the calendar and notification code |
| B | One table; todo = checklist item inside a note | Closest to Apple Notes, but the calendar and notifications would have to decrypt and parse every note |
| C | Plain-text notes, separate todos | Simplest, but no checklist or formatting, so it does not feel like Apple Notes |

**(owner)** picked: A, the author's recommendation.

## Design

### Data

`note_folders`: `id uuid`, `user_id`, `name text` (1-60 chars), `created_at`. Flat, no nesting. Unique `(user_id, lower(name))`. Deleting a folder moves its notes to "All notes" (`folder_id` set null), it never deletes notes.

`notes`: `id uuid`, `user_id`, `folder_id uuid null` (composite FK `(folder_id, user_id)`, trap in the rules list), `title_enc text`, `body_enc text`, `pinned bool default false`, `version int default 1`, `created_at`, `updated_at`, `deleted_at timestamptz null`.

- `title_enc` / `body_enc` use the existing AES-256-GCM scheme from `src/lib/secrets.ts`, with a **separate key derived from `DATA_ENCRYPTION_KEY`** by HKDF under its own label (`pursemind notes v1`), mirroring `deriveSecretsKey`. No new env variable. AAD binds table, column, row id and owner (same pattern as `amountAad`). Plaintext is **not** padded to hide length (unlike amounts); length leakage of notes is accepted.
- Body is the editor's JSON document serialised to a string, then encrypted.
- Readers throw on a value that does not decrypt; they never show an empty note.
- Search runs in the app: a list/search request decrypts the user's non-deleted notes and filters in memory. Fine at personal scale (thousands of notes); revisit past ~5k. Do not add DB indexes for text search (trap 13 and the encryption make them useless).
- `version` is for optimistic concurrency: an autosave sends the version it started from; a mismatch returns an error key and the UI shows "This note changed on another device. Reload." (no merge).
- **Trash:** delete sets `deleted_at`; "Recently deleted" view with Restore and Delete forever; a daily purge of rows older than 30 days (extend the existing `purge_due_deletions` cron pattern or add a sibling pg_cron function; author's call). Included in v1 because an accidental delete of private writing is the worst failure here.

`todos`: `id uuid`, `user_id`, `title text` (1-200), `due_date date null`, `done bool default false`, `done_at timestamptz null`, `created_at`. **Title is plain text on purpose**: the notification body and calendar are built server-side and notification bodies are plain text; encrypting would force the worker to hold the key for no real gain. This is the author's call; tell the owner about the difference in the settings or docs. Index `(user_id, due_date) where done = false`.

All three tables: RLS own rows only, `check` constraints on lengths, explicit grants.

### Editor

Tiptap (`@tiptap/react`, `@tiptap/starter-kit`, task list and task item extensions), loaded dynamically on `/notes` only. Toolbar: heading, bold, italic, bullet list, numbered list, checklist. Autosave debounced (~800 ms) plus on blur and on navigation, with a visible "Saving / Saved / Could not save" state. The builder must verify Tiptap works with React 19 and the Next 16 build (use ctx7 docs), and fall back to the closest working editor if it does not.

Layout: desktop three panes (folders, list, editor) in the content area (`@container/main`, grids switch on container width); phone shows folders, then list, then editor as separate screens with a back button. Note list rows show title (first line if the title is empty), a one-line preview, relative date, pin icon.

### Todos and calendar

`/todos` page as described in Goals. Quick-add input at the top; Enter creates. Optimistic tick with rollback on error.

Calendar: `getTodosForMonth(month)` returns open and done todos with due dates in the visible month; the grid cell shows a small marker, the day panel gets a "Todos" section (tick, delete, add with date prefilled). Overdue open todos are not pulled into past days beyond their own date.

### Notifications

In `syncNotifications` add: for open todos with `due_date <= today`, and not overdue by more than 7 days, push a `todo_due` row (title key, body JSON `{title, date}`, link `/todos`, dedupe key `todo:<id>:<due_date>`). Needs the `notifications.type` check/enum extended in the migration and `format.ts` taught the new type (en and bn). The existing worker job calls the same function, so no new scheduler.

### Backup, restore, deletion

Backup JSON gains `notes`, `note_folders`, `todos` (notes decrypted inside the user's own file, like amounts). `restore_backup` and its web layer accept the new arrays, files without them still restore (older backups), notes are re-encrypted by the app after restore, the same marker-and-seal idea as amounts is **not** required: build the restore so the app encrypts before writing (builder decides how; keep the restore atomic). Account deletion cascades through the new foreign keys; the SQL account-deletion test is extended.

### Navigation and chrome

Add Notes and Todos to `PRIMARY_NAV` after Calendar (icons `NotebookPenIcon`, `ListChecksIcon`); `MOBILE_TABS` unchanged, so both sit under "More". `loading.tsx` skeleton for each route using the shared skeleton blocks. Admin area untouched.

### Security

Every action: auth via `requireUser`, zod parse, rate-limited by the central write limiter in `proxy.ts` (no new tier needed). Note content must never go to the AI context, audit log, notification text, logs or error messages. No note text in URLs (notes are addressed by id).

### Tests

- SQL: extend `rls.test.sql` (no cross-user reads or writes, no anon), a `notes.test.sql` for constraints, folder delete behaviour, trash purge; account-deletion test extended.
- Unit: schemas, notes crypto round trip and AAD binding (moving a ciphertext to another row fails), in-memory search, todo grouping (overdue/today/upcoming) in Dhaka time, notification row builder, calendar month grouping, backup export shape.
- Browser check (Playwright MCP, local Supabase): create note with a checklist, tick, reload and see it persisted decrypted, search, pin, folder move, trash and restore; add a todo from the calendar day panel; see the notification; 360 px and desktop, light/dark, Bangla.

### Rollout

Migration applied to local with `supabase migration up`, types regenerated, then hosted with `supabase db push` before deploying the code (same order as migration 026). Update `docs/PROJECT_STATUS.md` and `docs/SESSION_RESUME.md` when done.

## Left to the builder

Exact Tiptap packages and toolbar look, the trash purge mechanism, how restore re-encrypts notes, empty states and copy (en and bn), icon choices, whether the notes list pages past a few hundred notes, the todo grouping UI details.

## Calls made after the builder check (author's, change if you disagree)

1. **Restore of notes:** mirror the amounts restore path (read how `restore_backup`, markers and `sealMarkers` handle amounts and reuse that shape for `title_enc`/`body_enc`); restore stays one atomic transaction and a failure leaves existing data untouched.
2. **Todo notifications:** one notification per todo per due date (dedupe key), not one per day. Not shown after 7 days overdue; the `/todos` page still shows overdue items. A todo ticked, deleted or re-dated stops producing new notifications; an already-created one stays in the bell (the user can clear it). "Today" is Dhaka time.
3. **Pin and folder move:** change `pinned`/`folder_id` and bump `updated_at` but **not** `version`, so they never block an edit in progress. Only title/body edits bump `version`.

## Open risks

- Encrypting notes with a key derived from `DATA_ENCRYPTION_KEY` means losing that key loses notes too (already true for amounts; back it up).
- In-memory search cost grows with note count and size.
- Todo titles are readable in a database dump (see above).
