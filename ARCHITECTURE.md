# Architecture Note

## The product slice I chose

The brief is deliberately open-ended. My read: the hard part of a "Google Docs–inspired" tool isn't the editor widget — TipTap gives you that — it's making **editing, files, and access control** behave coherently together with **persistence you can trust** on a 4–6 hour clock.

So I drew the line here:

**In scope, done properly:**
- A rich-text editing loop that feels real: instant toolbar formatting, debounced auto-save with visible save state, and content that survives refresh **with formatting intact** (stored as the editor's own HTML, not lossy plain text).
- File upload twice, because the brief lets me choose: **import** `.txt`/`.md`/`.docx` into a new editable document (formatting converted, not flattened), and **attachments** on a document with access-checked downloads.
- A sharing model with intent: owner → viewer/editor grants, server-side enforcement on every route (the UI hides controls, but the API is the source of truth), and owned-vs-shared clearly separated in the UI.
- Persistence with two interchangeable backends behind one interface: a zero-setup local JSON file store by default, and real MongoDB via Mongoose when `MONGODB_URI` is set.
- Tests that assert the security-relevant behaviour (who can read/write what), not just happy paths.

**Deliberately out of scope** (each explained in SUBMISSION.md too): real-time co-editing/cursors, comments and suggestions, version history, export to PDF, image embedding in content, granular per-paragraph permissions, admin/roles, OAuth. These are all "another quarter" items that would have consumed the timebox without strengthening the core slice.

## Stack decisions

| Decision | Choice | Why |
|---|---|---|
| Editor | **TipTap 2** (ProseMirror) | The one place not to hand-roll. Gives a schema-safe document model, clean HTML get/set, keyboard shortcuts, and a headless API so the toolbar/toolbar state are trivial. Stored format = TipTap's HTML, which round-trips reliably. |
| Frontend | **React 18 + Vite** | Fast, minimal, no framework lock-in. One page of routing state (dashboard ↔ editor) didn't justify a router. |
| Backend | **Express 4** | Boring on purpose. Route → middleware → store, every handler wrapped in try/catch into one error middleware. |
| Auth | **JWT + bcryptjs** | Enough to make "share with another user" real without pulling in a session store. Token in localStorage, verified by one `auth` middleware. |
| `.docx` | **mammoth** | Converts to semantic HTML (headings, bold, lists) instead of raw text — then a small allow-list sanitizer maps it to what the editor schema accepts. |
| Uploads | **multer 2** (disk storage) | Files land in `server/uploads/`, metadata in the store. Downloads are gated by the same `loadDoc` access check as everything else. |
| Storage | **JSON file store (default) + Mongoose (optional)** | Reviewers must be able to run this with zero services — that argues for a file store. But a "MERN" app should also genuinely be MongoDB-capable, so both backends implement one store interface (`server/src/db/`) and the routes never know which is active. |
| Tests | **Vitest + Supertest** | Test the actual Express app over HTTP — the same surface the browser uses. |

## Request flow

```
React (Vite build, served by Express in prod)
   │  fetch /api/*  (Bearer JWT)
   ▼
Express app  (server/src/app.js)
   │  auth middleware → req.user
   │  route handlers (auth / users / documents)
   │  loadDoc middleware → req.doc + req.access (owner|editor|viewer|null, else 403)
   ▼
Store interface  (server/src/db/index.js)
   ├── fileStore.js   (JSON at DATA_DIR/db.json, atomic write via tmp+rename)   ← default
   └── mongoStore.js  (Mongoose models: User, Document)                          ← MONGODB_URI set
```

## Data model

```
User     id, username (unique, case-insensitive), passwordHash, createdAt
Document id, title, content (editor HTML), owner,
         sharedWith: [{ user, role: 'viewer'|'editor' }],
         attachments: [{ filename, storedName, mimetype, size, uploadedBy, createdAt }],
         createdAt, updatedAt
```

The **role check lives in one function**: `getAccess(doc, userId) → 'owner' | 'editor' | 'viewer' | null` (`server/src/utils/access.js`). Every document route runs it via the `loadDoc` middleware; write routes add `canWrite`, owner-only routes add `ownerOnly`. Adding a new role later means changing one function, not auditing every route.

## Key trade-offs, honestly

- **JSON file store by default.** It is not what you'd run for 10k users — no concurrent-writer safety beyond atomic rename, whole-file loads in memory. But it makes the assignment *trivially runnable*, and because it sits behind the same interface as the Mongoose store, it's a deployment choice, not a rewrite. Documented, not hidden.
- **Saving is last-write-wins.** Debounced PATCH of the full content HTML. Two people editing the same document simultaneously will clobber each other. Real-time co-editing (Yjs/OT) is the honest "next", and I chose not to fake it with polling.
- **Content stored as HTML, not ProseMirror JSON.** Slightly less schema-strict, but human-readable in the DB, trivial to render/import/export, and sanitised on the way in from outside sources (mammoth output goes through an allow-list). TipTap normalises anything unexpected when it loads.
- **No router.** Two screens; a state variable avoids a dependency. If a third screen appears, add a router.
- **Import sanitizer is an allow-list of tags, not a full HTML sanitizer.** For .docx input (trusted binary format converted by mammoth) that's proportionate; the Markdown converter escapes raw HTML in the source so user markdown can't inject script tags.

## Security posture (right-sized, not enterprise)

- Passwords hashed with bcrypt (cost 10); never returned in any response (`publicUser` projection).
- JWT verified on every `/api/documents`, `/api/users` request; `req.user` is re-checked against the store so deleted accounts lose access.
- All access decisions server-side. The client additionally disables the editor for viewers, but a forged PATCH from a viewer still gets 403 (covered by tests).
- Uploads: size-limited (multer), stored under random names, never served statically — only through the access-checked download route. Original filename only used in Content-Disposition.
- Input validation: username regex, password length, title non-empty ≤200 chars, content ≤200k chars, role enum, import extension allow-list — all return 400 with a message.

## What I'd do next with another 2–4 hours

1. **Real-time co-editing** with Yjs + TipTap collaboration extension over a WebSocket (`y-websocket`), presence cursors, and per-user undo. The TipTap extension makes this the natural next step.
2. **Version history** — store content snapshots on save (already have updatedAt + content; a `revisions` array behind a "History" panel is cheap now that the model is settled).
3. **Confirm-before-delete for shares / transfer ownership**, plus a proper toast system instead of inline error boxes.
4. **Playwright end-to-end test** in CI alongside the Vitest suite (the screenshot script in `scripts/` is already 80% of one).
5. **Mongo indexes and pagination** on `listDocumentsForUser` once a user has hundreds of docs.
