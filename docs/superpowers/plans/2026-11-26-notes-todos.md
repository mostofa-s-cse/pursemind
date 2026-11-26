# Notes and Todos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an Apple-Notes-style `/notes` (folders, pin, search, rich text with checklists, trash) with encrypted content, and a `/todos` list whose due dates appear on the calendar and in notifications.

**Architecture:** Three new tables (`note_folders`, `notes`, `todos`) with RLS. Note title and body are AES-256-GCM ciphertext written and read by the app with a key derived from `DATA_ENCRYPTION_KEY` (same scheme as `src/lib/money-crypto.ts`); search is in-memory after decryption. Todos are plain rows so the calendar page and `syncNotifications` read them directly. Backup, restore and account deletion are extended.

**Tech Stack:** Next.js 16 (read `node_modules/next/dist/docs/` before writing routes/actions), Supabase Postgres + RLS, zod v4, Tiptap, shadcn (Base UI), `node:test` for unit tests, SQL tests via `pnpm test:sql`.

**Spec:** `docs/superpowers/specs/2026-11-26-notes-todos-design.md` (read it and "Calls made after the builder check" first).

## Global Constraints

- Work on branch `feat/notes-todos` cut from `dev`. Commit messages: no `Co-Authored-By` trailer (owner rule in memory and `docs/PROJECT_STATUS.md`); commit only when the owner has asked for commits.
- Every new table: RLS `user_id = auth.uid()`, explicit grants to `authenticated` only (no `anon`, no `service_role`), `rls.test.sql` must still pass. New functions: `revoke execute ... from public, anon` and grant explicitly; triggers on user-owned tables are `SECURITY DEFINER`.
- Server actions take `unknown`, parse with zod, return `ActionResult`, call `revalidatePath("/", "layout")` after writes; client calls wrapped in `guard()` (`src/lib/net/guard.ts`); errors are i18n keys.
- Note title/body text must never reach the AI context, audit log, notification text, logs, error messages or URLs.
- "Today" is Dhaka time (`today()` from `src/lib/dates.ts`); week starts Saturday.
- shadcn is Base UI: `render={<Link/>}`, never `asChild`. Both `en` and `bn` locale keys for every string; `node scripts/check-i18n.mjs` passes.
- Limits (author's call): note title 200 chars, serialized body 200 000 chars, folder name 60, todo title 200.
- Use the `ctx7` CLI for Tiptap docs (`npx ctx7@latest library Tiptap "<question>"`), not memory.
- Before each task's commit: `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm test` pass.

## Review Focus

1. Empty note (blank title and body): saved, listed as "Untitled", opens, no crash.
2. Same note edited in two tabs: second save gets `notes:errors.conflict` and the UI says so; nothing is silently overwritten.
3. Bangla and emoji in title/body and search: round-trips through encryption; search is case-insensitive and finds Bangla.
4. Todo due "today" near midnight: decided by Dhaka date, not UTC (00:30 Dhaka is still the previous UTC day).
5. Missing/wrong `DATA_ENCRYPTION_KEY` or a corrupted value: notes page shows an error state, never a blank list or an empty note that autosave could then write over.

---

## File structure

- `supabase/migrations/20261126000038_notes_todos.sql`: tables, RLS, grants, notification type, purge function and cron, `restore_backup` + `seal_notes` changes.
- `supabase/tests/notes.test.sql` (new), `rls.test.sql` and `account-deletion.test.sql` (extend).
- `src/lib/notes-crypto.ts` + test: key derivation, AAD, encrypt/decrypt.
- `src/lib/data/notes-core.ts` + test (pure, no `server-only`): preview, title fallback, search match, sort.
- `src/lib/data/notes.ts` (server-only reads), `src/lib/data/notes-seal.ts` (+ test), `src/lib/data/todos-core.ts` + test, `src/lib/data/todos.ts`.
- `src/features/notes/{schemas.ts,actions.ts,notes-shell.tsx,folder-list.tsx,note-list.tsx,note-editor.tsx,editor-toolbar.tsx,use-autosave.ts}`, `src/features/todos/{schemas.ts,actions.ts,todo-list.tsx,todo-form.tsx}`.
- `src/app/(app)/notes/{page.tsx,loading.tsx}`, `src/app/(app)/todos/{page.tsx,loading.tsx}`.
- Modify: `src/components/layout/nav.ts`, `src/lib/schemas/search.ts`, calendar page/grid/day-panel, `src/lib/data/notifications.ts`, `notification-rows.ts`, `src/features/notifications/{format.ts,notification-list.tsx}`, `src/lib/schemas/api.ts`, `src/lib/data/backup-export.ts`, `src/app/api/backup/route.ts`, `worker/jobs/restore-backup.ts`, locales `en`/`bn`, `src/types/database.ts` (regenerated), `docs/PROJECT_STATUS.md`, `docs/SESSION_RESUME.md`.

---

### Task 1: Database: tables, RLS, trash purge, SQL tests

**Files:**
- Create: `supabase/migrations/20261126000038_notes_todos.sql`, `supabase/tests/notes.test.sql`
- Modify: `supabase/tests/rls.test.sql`, `supabase/tests/account-deletion.test.sql`, `src/types/database.ts` (regenerate)

**Interfaces:**
- Produces tables: `note_folders(id uuid pk default gen_random_uuid(), user_id, name text check 1..60, created_at)` unique `(user_id, lower(name))` and unique `(id, user_id)`; `notes(id uuid pk, user_id, folder_id uuid null, title_enc text not null, body_enc text not null, pinned bool default false, version int default 1, created_at, updated_at, deleted_at timestamptz null)` with composite FK `(folder_id, user_id) -> note_folders(id, user_id) on delete set null (folder_id)`; `todos(id, user_id, title text check 1..200, due_date date null, done bool default false, done_at timestamptz null, created_at)` with index `(user_id, due_date) where not done`. All `user_id` FK `auth.users on delete cascade`.
- Produces `notifications.type` accepting `'todo_due'`; `purge_deleted_notes() returns int` (deletes notes with `deleted_at < now() - interval '30 days'`, security definer, executable by nobody but the cron owner) scheduled daily with pg_cron guarded the same way as migration 026.

- [ ] **Step 1: Write `supabase/tests/notes.test.sql`** (style of `amount-columns.test.sql`): asserts RLS blocks user B from selecting/updating/deleting/inserting-as-A rows in all three tables; `anon` has no privileges; a note cannot reference another user's folder; deleting a folder leaves the note with `folder_id null`; `purge_deleted_notes()` removes a note trashed 31 days ago and keeps one trashed 29 days ago; title/length checks reject `''` and 201-char todo title; `notifications` accepts `type = 'todo_due'`; `anon`/`authenticated` cannot execute `purge_deleted_notes`.
- [ ] **Step 2:** Run `pnpm test:sql`. Expected: `notes.test.sql` FAIL (tables missing).
- [ ] **Step 3: Write the migration.** Mirror migration 026 for the cron guard and 012/017 for grants (`grant select, insert, update, delete on ... to authenticated`; revoke from `anon`, `service_role`). Replace the `notifications.type` check by dropping the existing constraint (look up its name with `\d notifications`) and recreating it with the old list plus `'todo_due'`.
- [ ] **Step 4:** `supabase migration up`, then `pnpm test:sql`. Expected: all files PASS. Extend `rls.test.sql` matrix and `account-deletion.test.sql` (user with a folder, note and todo is deleted, nothing remains) until they pass.
- [ ] **Step 5:** Regenerate types: `supabase gen types typescript --db-url postgresql://postgres:postgres@127.0.0.1:54322/postgres --schema public > src/types/database.ts`; `pnpm exec tsc --noEmit` passes.
- [ ] **Step 6:** Commit `feat(db): notes, note folders and todos tables`.

### Task 2: Notes crypto and pure core

**Files:**
- Create: `src/lib/notes-crypto.ts`, `src/lib/notes-crypto.test.ts`, `src/lib/data/notes-core.ts`, `src/lib/data/notes-core.test.ts`

**Interfaces:**
- Produces (`notes-crypto.ts`): `class NoteDecryptError extends Error`; `notesAad(column: "title_enc" | "body_enc", rowId: string, userId: string): string` returning `note:${column}:${rowId}:${userId}`; `deriveNotesKey(dataKey: string): string` (HKDF-SHA256, label `pursemind notes v1`, same shape as `deriveSecretsKey` in `src/lib/secrets.ts`, rejects a non-32-byte key); `encryptNoteText(text: string, aad: string, dataKey?: string): string`; `decryptNoteText(blob: string, aad: string, dataKey?: string): string` (throws `NoteDecryptError` on any failure, never returns ""). Default key comes from `env().DATA_ENCRYPTION_KEY` via `requireDataKey` in `src/lib/money-crypto.ts`.
- Produces (`notes-core.ts`): `type NoteDoc = { type: string; content?: NoteDoc[]; text?: string; attrs?: Record<string, unknown> }`; `plainText(doc: unknown): string` (concatenates text nodes with a space between blocks, tolerates junk input by returning ""); `previewOf(doc: unknown, max?: number): string` (default 120, ellipsis when cut); `titleOrFallback(title: string, doc: unknown): string` (title, else first non-empty line of the body, else `""` — the UI shows the translated "Untitled"); `matchesQuery(item: { title: string; text: string }, q: string): boolean` (case-insensitive via `toLocaleLowerCase`, every whitespace-separated term must appear); `sortNotes<T extends { pinned: boolean; updatedAt: string }>(items: T[]): T[]` (pinned first, then `updatedAt` desc).

- [ ] **Step 1: Write failing tests.** Crypto: round trip of `"হ্যালো 👋 world"`; wrong AAD (other row id, other user id, other column) throws `NoteDecryptError`; different `dataKey` throws; tampered blob throws; two encryptions of the same text differ; `deriveNotesKey` differs from `deriveSecretsKey` for the same input; the derived key is not the raw key. Core: `plainText` on a nested doc with a task list; junk (`null`, `"x"`, `{}`) returns `""`; `previewOf` cuts at 120 with `…`; `matchesQuery({title:"Bazar", text:"চাল ডাল"}, "bazar চাল")` true, `"BAZAR"` true, `"xyz"` false; `sortNotes` pins first.
- [ ] **Step 2:** Run `pnpm test`. Expected: both new files FAIL.
- [ ] **Step 3:** Implement both modules (reuse `encryptSecret`/`decryptSecret`/`isMasterKey` from `src/lib/secrets.ts`; no `server-only` import in `notes-core.ts`).
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(notes): encryption helpers and pure note helpers`.

### Task 3: Notes data layer and actions

**Files:**
- Create: `src/lib/data/notes.ts`, `src/features/notes/schemas.ts`, `src/features/notes/schemas.test.ts`, `src/features/notes/actions.ts`
- Modify: `src/lib/schemas/search.ts` (add `notesSearchSchema`)

**Interfaces:**
- Consumes: Task 2 exports; `requireUser` from `src/lib/data/session.ts`.
- Produces (`notes.ts`, server-only): `type NoteListItem = { id: string; title: string; preview: string; folderId: string | null; pinned: boolean; updatedAt: string; deletedAt: string | null }`; `type NoteFull = NoteListItem & { body: unknown; version: number }`; `type FolderItem = { id: string; name: string; count: number }`; `listNotes(opts: { folderId?: string | "none"; q?: string; trash?: boolean }): Promise<NoteListItem[]>` (selects rows, decrypts title and body, filters/sorts with `matchesQuery`/`sortNotes`; `trash: true` lists only deleted rows; throws on a decrypt failure so the page can show the error state); `getNote(id: string): Promise<NoteFull | null>`; `listFolders(): Promise<FolderItem[]>` (counts exclude trashed notes).
- Produces (`schemas.ts`): `noteCreateSchema { folderId: uuid | null }`; `noteSaveSchema { id: uuid, version: int >= 1, title: string max 200, body: object (the editor doc), }` where the serialized body is refused above 200 000 chars with `validation.noteTooLong`; `folderSchema { name: trimmed 1..60 }`; `notesSearchSchema { folder?: uuid | "none", note?: uuid, q?: string max 100, view?: "trash" }`.
- Produces (`actions.ts`, `"use server"`): `createNote(input: unknown): Promise<ActionResult & { id?: string }>` (generates `crypto.randomUUID()` first because the id is in the AAD, inserts an empty note, returns its id); `saveNote(input: unknown): Promise<ActionResult & { version?: number }>` (update where `id` and `version` match and `deleted_at is null`, set `version + 1` and `updated_at`; no row matched → `{ ok: false, error: "notes:errors.conflict" }` if the note still exists, else `errors.notFound`); `setNotePinned(id: unknown, pinned: unknown)` and `moveNote(id: unknown, folderId: unknown)` (bump `updated_at`, **not** `version`); `trashNote(id)`, `restoreNote(id)`, `deleteNoteForever(id)` (only allowed on already-trashed notes); `saveFolder(rawId: unknown, input: unknown)` (duplicate name → field error `validation.folderExists`); `deleteFolder(id)`.

- [ ] **Step 1: Write failing tests** in `schemas.test.ts`: empty title allowed; 201-char title rejected; body over limit rejected; version 0 rejected; folder name `"  "` rejected; `notesSearchSchema` ignores junk via `parseSearch` (existing helper behavior).
- [ ] **Step 2:** Run `pnpm test`. Expected: FAIL.
- [ ] **Step 3:** Implement schemas, data functions and actions following `src/features/goals/actions.ts`. Reads decrypt with `notesAad`; writes encrypt with `notesAad` using the row's own id and `user.id`.
- [ ] **Step 4:** Run `pnpm test` and `pnpm exec tsc --noEmit`. Expected: PASS.
- [ ] **Step 5:** Against local Supabase as a real user (a small throwaway script in the scratchpad using `pnpm seed:dev` users, not committed): create a note, confirm `title_enc`/`body_enc` in the DB are not plaintext (`select title_enc from notes`), save with a stale version returns the conflict error, pin/move leave `version` unchanged.
- [ ] **Step 6:** Commit `feat(notes): data functions and actions`.

### Task 4: Notes UI, editor, navigation

**Files:**
- Create: `src/app/(app)/notes/page.tsx`, `src/app/(app)/notes/loading.tsx`, `src/features/notes/{notes-shell.tsx,folder-list.tsx,note-list.tsx,note-editor.tsx,editor-toolbar.tsx,use-autosave.ts}`
- Modify: `src/components/layout/nav.ts`, `src/components/layout/mobile-nav.tsx` (colour map), `src/components/shared/skeletons.tsx`, `src/i18n/locales/{en,bn}/*.json` (new `notes` namespace; register it in `src/i18n/config.ts`), `package.json`

**Interfaces:**
- Consumes: Task 3 data functions and actions; `PageHeader`, `ConfirmDialog`, `EmptyState` from `src/components/shared`.
- Produces: route `/notes?folder=&note=&q=&view=trash`; `PRIMARY_NAV` entries `{ href: "/notes", key: "notes", icon: NotebookPenIcon }` and `{ href: "/todos", key: "todos", icon: ListChecksIcon }` after Calendar; `useAutosave(opts: { delayMs: number; save: () => Promise<{ ok: boolean }>; }): { state: "idle" | "saving" | "saved" | "error"; schedule(): void; flush(): Promise<void> }`.

- [ ] **Step 1:** Run `npx ctx7@latest library Tiptap "React 19 Next.js app router useEditor immediatelyRender task list"` then `docs` for the chosen id. Install `@tiptap/react @tiptap/pm @tiptap/starter-kit @tiptap/extension-task-list @tiptap/extension-task-item` (pnpm). If it does not build or run under React 19 / Next 16, report back before switching editors.
- [ ] **Step 2:** Add the `notes` namespace strings (en and bn): nav label, folders ("All notes", "Recently deleted", new folder), editor toolbar tooltips, saving states, empty states, untitled, conflict and error messages, trash actions. Add the `todos` nav label to `common`. Run `node scripts/check-i18n.mjs`.
- [ ] **Step 3:** Build `page.tsx` (Server Component): parse `searchParams` with `parseSearch(notesSearchSchema, ...)`, load `listFolders`, `listNotes`, and `getNote` for `?note=`; wrap reads in try/catch and render an error card (translated, with a retry link) on a decrypt failure instead of an empty list (Review Focus 5). Build `loading.tsx` from shared skeleton blocks.
- [ ] **Step 4:** Build the client shell: three panes in `@container/main` on wide containers; on phones show folders, list, editor one at a time with a back button. Note rows: title (or translated "Untitled"), one-line preview, relative date, pin icon. Row menu: pin, move to folder, move to trash. Trash view: Restore, Delete forever (confirm dialog). New-note button and new-folder dialog.
- [ ] **Step 5:** Build the editor as a dynamically imported client component (`next/dynamic`, `ssr: false`) so no other route loads Tiptap. Toolbar: heading, bold, italic, bullet list, numbered list, checklist. Title input above the body. `useAutosave` debounces 800 ms, flushes on blur and before navigating to another note, shows Saving/Saved/Could not save; on `notes:errors.conflict` show a banner "changed elsewhere, reload" and stop autosaving; keep the latest version number from each successful save. Every action call goes through `guard()`.
- [ ] **Step 6:** `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm build`; confirm the editor chunk is not in other routes' bundles (build output).
- [ ] **Step 7:** Browser check (Playwright MCP against local `pnpm dev`, user `iqbal@test.com`): create a note with a checklist, tick an item, reload and see it persisted; empty note shows "Untitled" (Review Focus 1); open the same note in two tabs, edit both, second gets the conflict banner (Review Focus 2); Bangla + emoji text and search for it, and `BAZAR` finds `bazar` (Review Focus 3); pin, move to folder, delete folder keeps note, trash and restore; 360 px and desktop, light and dark, Bangla. Fix what breaks.
- [ ] **Step 8:** Commit `feat(notes): notes page with rich text editor, folders, pin and trash`.

### Task 5: Todos

**Files:**
- Create: `src/lib/data/todos-core.ts`, `src/lib/data/todos-core.test.ts`, `src/lib/data/todos.ts`, `src/features/todos/{schemas.ts,schemas.test.ts,actions.ts,todo-list.tsx,todo-form.tsx}`, `src/app/(app)/todos/{page.tsx,loading.tsx}`
- Modify: `src/components/shared/skeletons.tsx`, locales (`finance` or a new `todos` namespace, both languages)

**Interfaces:**
- Produces (`todos-core.ts`, pure): `type Todo = { id: string; title: string; dueDate: string | null; done: boolean; doneAt: string | null; createdAt: string }`; `groupTodos(todos: Todo[], today: string): { overdue: Todo[]; today: Todo[]; upcoming: Todo[]; noDate: Todo[]; done: Todo[] }` (overdue sorted oldest first, upcoming soonest first, done most recently completed first; done todos never appear in other groups).
- Produces (`todos.ts`, server-only): `listTodos(): Promise<Todo[]>`; `listTodosForMonth(range: { from: string; to: string }): Promise<Todo[]>` (due date in range, done or not).
- Produces (`schemas.ts`): `todoSchema { title: trimmed 1..200, dueDate: isoDate | null }` (use `isoDate` from `src/lib/schemas/common`).
- Produces (`actions.ts`): `saveTodo(rawId: unknown, input: unknown): Promise<ActionResult>`, `setTodoDone(id: unknown, done: unknown): Promise<ActionResult>` (sets `done_at` now or null), `deleteTodo(id: unknown): Promise<ActionResult>`.

- [ ] **Step 1: Write failing tests.** `groupTodos("2026-11-26")`: due `2026-11-25` overdue, `2026-11-26` today, `2026-11-27` upcoming, `null` noDate, a done todo in `done` only; ordering rules; empty list gives five empty arrays. Schema: empty/blank title rejected, 201 chars rejected, `2026-02-30` rejected, `null` date accepted.
- [ ] **Step 2:** Run `pnpm test`. Expected: FAIL.
- [ ] **Step 3:** Implement core, schemas, data, actions.
- [ ] **Step 4:** Build the page: quick-add input (Enter creates, optional date picker using the existing `DatePicker`), grouped sections with counts, optimistic tick with rollback and toast on error (`guard()`), edit and delete (`ConfirmDialog`), empty state, `loading.tsx` skeleton.
- [ ] **Step 5:** `pnpm test`, `tsc`, `lint`, `node scripts/check-i18n.mjs`. Expected: PASS.
- [ ] **Step 6:** Browser check: add with and without date, tick and untick, edit date, delete; 360 px, dark, Bangla. Commit `feat(todos): todos page`.

### Task 6: Calendar integration

**Files:**
- Modify: `src/app/(app)/calendar/page.tsx`, `src/features/calendar/calendar-grid.tsx`, `src/features/calendar/day-panel.tsx`, locales

**Interfaces:**
- Consumes: `listTodosForMonth`, `setTodoDone`, `saveTodo`, `Todo`.
- Produces: `CalendarGrid` gains prop `todoDays: string[]` (dates with at least one open todo, a small marker distinct from the bill/debt marker); `DayPanel` gains props `todos: Todo[]` (that day's todos) and `selectedDate: string`; the panel shows a Todos section with tick boxes and an add input that saves with `dueDate: selectedDate`.

- [ ] **Step 1:** Add `listTodosForMonth(range)` to the page's `Promise.all`; derive `todoDays` and the selected day's todos. Read `calendar-grid.tsx` and `day-panel.tsx` for the existing marker and section patterns first.
- [ ] **Step 2:** Implement marker, panel section and add input (client part wrapped in `guard()`); ticking from the panel refreshes through the existing `revalidatePath`.
- [ ] **Step 3:** Browser check: a todo due on a visible day shows a marker; selecting the day lists it; ticking removes the marker (all done); adding from the panel gives it that date and it appears on `/todos`; 360 px and dark.
- [ ] **Step 4:** `tsc`, `lint`, `pnpm build`. Commit `feat(calendar): show todos on days and add from the day panel`.

### Task 7: Todo notifications

**Files:**
- Modify: `src/lib/data/notification-rows.ts` (+ its test), `src/lib/data/notifications.ts`, `src/features/notifications/format.ts` (+ `format.test.ts`), `src/features/notifications/notification-list.tsx`, locales (where `notifications.debtDueLent` lives, both languages)

**Interfaces:**
- Produces: `todoDueRow(userId: string, todo: { id: string; title: string; due_date: string }): Insert<"notifications">` with `type: "todo_due"`, `title: "notifications.todoDue"`, `body: JSON.stringify({ name: todo.title, date: todo.due_date })`, `link: "/todos"`, `dedupe_key: \`todo:${id}:${due_date}\``; `todoDueWindow(today: string): { from: string; to: string }` returning `{ from: today minus 7 days, to: today }` as ISO dates.
- `syncNotifications` adds rows for `todos` where `done = false` and `due_date` between `from` and `to` inclusive.

- [ ] **Step 1: Write failing tests:** `todoDueRow` fields and dedupe key; `todoDueWindow("2026-11-26")` is `{from:"2026-11-19", to:"2026-11-26"}`; a due date of `2026-11-18` is outside; Dhaka boundary: `today()` computed from `2026-11-25T18:30:00Z` equals `2026-11-26` (Review Focus 4, using the existing dates helper); `format.ts` maps `todo_due` to the `warning` tone and the message renders `name` and `date`.
- [ ] **Step 2:** Run `pnpm test`. Expected: FAIL.
- [ ] **Step 3:** Implement; add `todo_due` icon (`ListChecksIcon`) to `notification-list.tsx`; add the title key in en and bn.
- [ ] **Step 4:** Run `pnpm test`, `node scripts/check-i18n.mjs`. Expected: PASS.
- [ ] **Step 5:** Browser check: todo due today appears in the bell once; reload and run `syncNotifications` again (visit any page) does not duplicate it; Bangla text renders. Commit `feat(notifications): remind about todos due or overdue`.

### Task 8: Backup, restore, account deletion

**Files:**
- Modify: `supabase/migrations/20261126000038_notes_todos.sql` (same migration if not yet applied anywhere shared; otherwise a new `..039_notes_restore.sql`), `src/lib/schemas/api.ts`, `src/lib/schemas/api.test.ts`, `src/lib/data/backup-export.ts` (+ test), `src/app/api/backup/route.ts`, `worker/jobs/restore-backup.ts`, the cron/sweep call sites of `sealMarkers`
- Create: `src/lib/data/notes-seal.ts`, `src/lib/data/notes-seal.test.ts`

**Interfaces:**
- Backup file gains arrays `note_folders` (`id`, `name`, `created_at`), `notes` (`id`, `folder_id`, `title: string`, `body: string` (serialized editor doc), `pinned`, `created_at`, `updated_at`; trashed notes are not exported), `todos` (`id`, `title`, `due_date`, `done`, `done_at`, `created_at`). All three are optional in `backupSchema` and default to `[]`, so older backups still validate and restore; version stays 1.
- `toBackupRow` handles `table === "notes"`: decrypt `title_enc` and `body_enc` into `title` and `body`, drop the `_enc` columns, `version`, `deleted_at`.
- `restore_backup(p jsonb)` extended: deletes the user's notes, folders and todos with the rest, inserts folders (ids remapped like other tables), notes (folder id remapped; `title_enc` and `body_enc` written as marker `'plain:' || base64url(utf8 text)`), todos. Atomic as before.
- `seal_notes(p_rows jsonb)` SQL function (mirror `seal_amounts` from migration 029: owner-scoped, security definer, `revoke execute ... from public, anon`) and `sealNoteMarkers(supabase: SupabaseClient<Database>, dataKey?: string): Promise<number>` in `notes-seal.ts` returning rows sealed; it first checks the key opens an already-sealed note (as `assertKeyMatches` does for amounts) and writes nothing on a mismatch. `notes.ts` readers throw `NoteDecryptError` on a marker (no readable marker).

- [ ] **Step 1: Write failing tests:** `backupSchema` accepts a file without the new arrays and one with them, rejects a note with a non-uuid id and a todo with `2026-02-30`; `toBackupRow("notes", ...)` returns plaintext `title`/`body` and no `_enc` fields; `sealNoteMarkers` with a mocked client turns `plain:` values into values `decryptNoteText` opens, leaves sealed rows alone, and writes nothing when the key does not open a sealed row; marker decode of Bangla/emoji text is lossless.
- [ ] **Step 2:** Run `pnpm test`. Expected: FAIL.
- [ ] **Step 3:** Read `restore_backup` (current definition: `pg_get_functiondef` on the local DB) and `seal_amounts` (migration 029), then implement the migration changes and the TypeScript pieces. Backup route reads the three tables (`select *`, notes filtered to `deleted_at is null`).
- [ ] **Step 4:** Call `sealNoteMarkers` after `sealMarkers` in `worker/jobs/restore-backup.ts` and wherever `sealMarkers` runs in the cron route and seal sweep.
- [ ] **Step 5:** Extend `supabase/tests/notes.test.sql`: `restore_backup` with notes leaves `plain:` markers, folder ids remapped, old notes gone; run `supabase migration up` (or `db reset` locally if the migration was edited), `pnpm test:sql`, `pnpm test`. Expected: PASS.
- [ ] **Step 6:** End-to-end locally: create a note and a todo, download backup (`/api/backup`), confirm they appear decrypted in the JSON, restore the file (job runs through `drainSoon`), confirm the note opens with the same text and the DB holds ciphertext. Commit `feat(backup): include notes, folders and todos`.

### Task 9: Docs and final verification

**Files:**
- Modify: `docs/PROJECT_STATUS.md` (feature table rows for `/notes` and `/todos`, a "Notes and todos (2026-11-26)" section with the encryption scheme, the plain todo title decision, search and trash behavior, restore marker format, the new migration, and any traps hit), `docs/SESSION_RESUME.md`

- [ ] **Step 1:** Run full checks: `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm test`, `pnpm test:sql`, `node scripts/check-i18n.mjs`, `pnpm build`. Expected: all pass.
- [ ] **Step 2:** Confirm the ciphertext claim on a fresh database row: `select left(title_enc, 12), left(body_enc, 12) from notes limit 3` shows `v1.` values, no readable text; set a wrong `DATA_ENCRYPTION_KEY` for one dev-server run and confirm `/notes` shows the error state and does not overwrite anything (Review Focus 5).
- [ ] **Step 3:** Update the two docs. Note for rollout: apply the migration to the hosted project with `supabase db push` **before** deploying this code, like migration 026.
- [ ] **Step 4:** Commit `docs: notes and todos status`.

---

## Self-review

- **Spec coverage:** notes page, folders, pin, search, rich text, checklist, autosave, trash, 30-day purge (Tasks 1-4); todos page (5); calendar marker, panel, add with date (6); notification with 7-day window, once per due date (7); backup/restore/account deletion (1, 8); nav, skeletons, i18n, both languages (4, 5); encryption with derived key and AAD, search in memory (2, 3); conflict via `version`, pin/move do not bump it (3); plain todo title (1, 5); docs and rollout order (9). Non-goals are not built.
- **Types:** `NoteListItem`/`NoteFull`/`FolderItem` (Task 3) are what Task 4 consumes; `Todo` (Task 5) is what Task 6 consumes; `todoDueRow` fields match the migration's `todo_due` type (Task 1) and `format.ts` (Task 7); `sealNoteMarkers` (Task 8) mirrors `sealMarkers`.
- **Known soft spot:** the exact name of the existing `notifications.type` check constraint and the exact current body of `restore_backup` are read from the database in Tasks 1 and 8 on purpose rather than guessed here.
