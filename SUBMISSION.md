# SUBMISSION.md — Exactly what is included

**Project:** CollabDocs — a lightweight, Google Docs–inspired collaborative document editor
**Stack:** MERN (MongoDB/Mongoose optional, Express, React, Node) + TipTap editor

---

## 1. What is in this folder

| Path | What it is |
|---|---|
| `README.md` | Setup + run instructions, demo accounts, command reference, API overview, step-by-step walkthrough |
| `ARCHITECTURE.md` | Architecture note: scope decisions, stack choices, data model, trade-offs, security posture, next steps |
| `AI_WORKFLOW.md` | AI workflow note: tools used, what AI sped up, what was changed/rejected, how correctness was verified |
| `SUBMISSION.md` | This file — the manifest |
| `DEPLOYMENT.md` | Step-by-step free deployment guide (Render + optional MongoDB Atlas); `render.yaml` blueprint included |
| `VIDEO_URL.txt` | Walkthrough video link (3–5 min, unlisted) |
| `render.yaml` | Render.com blueprint (one-click deploy config) |
| `samples/` | `demo-import.md`, `demo-import.docx`, `meeting-notes.txt` — sample files for the import/attachment flows |
| `docs/screenshots/` | 10 real screenshots captured from the running app (below) |
| `server/` | Express API: auth (JWT+bcrypt), documents CRUD, sharing, import (.txt/.md/.docx), attachments, JSON-file store + Mongoose store, seed script, 10 Vitest+Supertest tests |
| `client/` | React 18 + Vite + TipTap 2 single-page app: login screen, dashboard (owned vs shared), editor with toolbar + auto-save, share dialog, attachments panel |
| `scripts/screenshots.mjs` | Playwright script that reproduces the screenshots against a running server |
| `package.json` | Root scripts: `setup`, `seed`, `build`, `start`, `dev:server`, `dev:client`, `test` |

## 2. Review credentials (seeded accounts)

Created by `npm run seed` (also auto-run on the deployed instance):

| Username | Password | Role on the sample document |
|---|---|---|
| `alice` | `password123` | **Owner** |
| `bob` | `password123` | **Editor** (shared by alice) |
| `carol` | `password123` | **Viewer** (shared by alice) |

The login screen has one-click buttons for all three. `bob`/`carol` sign in instantly to demonstrate the shared-with-me flow.

## 3. Links

| **Walkthrough video (3–5 min, unlisted)** | See `VIDEO_URL.txt` |
|**Deployment Link**| https://collabdocs-beki.onrender.com


## 4. Feature status — what works end to end

All of the following were verified working via automated tests, live API smoke tests, and real-browser (Playwright) runs:

- ✅ **Create document** — dashboard → New document
- ✅ **Rename** — inline title, auto-saved
- ✅ **Rich-text editing** — bold, italic, underline, H1/H2/H3, bulleted lists, numbered lists, undo/redo (+ code, quote, horizontal rule)
- ✅ **Save & reopen** — debounced auto-save with visible *Saving… / Saved* indicator; survives refresh and full server restart; formatting preserved (stored as editor HTML)
- ✅ **Delete document** — owner only, with confirm
- ✅ **Import file → new document** — `.txt`, `.md` (formatting converted), `.docx` (headings/bold/lists preserved via mammoth + allow-list sanitizer)
- ✅ **Import file → existing document** — via API (`POST /api/documents/import?docId=…`, editor+); not exposed as a UI button (see gaps)
- ✅ **Attachments** — upload any file ≤10 MB, list, access-checked download, owner delete
- ✅ **Sharing** — owner grants viewer/editor by username (autocomplete), revoke, roles enforced server-side (viewer PATCH → 403), read-only UI for viewers
- ✅ **Owned vs shared distinction** — separate dashboard sections, tabs with counts, role badges, "Shared by *user*" metadata
- ✅ **Auth** — register/login, JWT, bcrypt; seeded demo accounts + quick login
- ✅ **Persistence** — JSON file store by default (zero setup) or MongoDB via Mongoose when `MONGODB_URI` is set; same interface, same behaviour
- ✅ **Validation & error handling** — 400/401/403/404/409/413 with JSON error messages, surfaced in the UI
- ✅ **Automated tests** — 10 integration tests (auth, ownership, share enforcement, revocation, imports incl. .docx formatting, attachments + access check, unsupported-type rejection)
- ✅ **Docs** — README, architecture note, AI workflow note, submission manifest, deployment guide
- ✅ **Screenshots** — 10 real captures in `docs/screenshots/`

## 5. What is intentionally partial or missing

Being explicit, per the brief:

**Not implemented (deliberate scope cuts):**
- ✖ Real-time co-editing / presence cursors (last-write-wins saves; no conflict resolution)
- ✖ Comments, suggestions, version history
- ✖ Export to PDF/Markdown (import works; export is not built)
- ✖ Image embedding inside document content (images can be *attached* to a document instead)
- ✖ UI button to import into an *existing* document (API supports it; dashboard import always creates a new doc)
- ✖ Password reset, email verification, OAuth
- ✖ Fine-grained per-document role management UI beyond owner/editor/viewer

**Known limitations, stated plainly:**
- The default JSON file store is single-file, in-memory, last-write-wins — fine for a reviewer flow, not for production concurrency. MongoDB mode is a config switch, not a rewrite.
- On hosts with ephemeral disks (Render free tier), the JSON store resets on redeploy/restart; the seed script re-creates the demo data on boot, and setting `MONGODB_URI` (Atlas free tier) removes the limitation entirely.
- Synthetic `.docx` tables are flattened to paragraphs; images inside `.docx` are dropped.
- Autosave debounce is 800 ms; a tab killed mid-typing inside that window loses the last keystrokes.

## 6. What I would build next with another 2–4 hours

1. **Real-time co-editing** — Yjs + TipTap collaboration extension over WebSocket, presence indicators, per-user undo (highest leverage; the editor is already TipTap).
2. **Version history** — snapshot on save + a History panel with restore (the data model already supports it; ~45 min).
3. **Import-into-current-document button** in the editor UI (the API endpoint exists — UI only).
4. **Playwright E2E test in CI** alongside Vitest (the screenshot script is most of it).
5. **Export to Markdown/PDF** from the existing HTML content.

## 7. Screenshots included (`docs/screenshots/`)

| File | Shows |
|---|---|
| `01-login.png` | Sign-in screen with one-click demo accounts |
| `02-dashboard-owner.png` | Alice's dashboard — Owned (1), Shared with me (0) tabs, Owner badge |
| `03-editor.png` | The sample document open in the editor with toolbar and save state |
| `04-share-dialog.png` | Share dialog — add by username with viewer/editor role, current grants |
| `05-attachments.png` | Attachments panel |
| `06-editor-saved.png` | Editor after a live edit — *Saved* indicator |
| `07-dashboard-shared.png` | Bob's dashboard — the shared document under "Shared with you" |
| `08-editor-editor-access.png` | Bob editing the shared document (editor access banner) |
| `09-imported-docx.png` | A real `.docx` file imported — headings and bullet lists preserved |
| `10-renamed.png` | Imported document after inline rename (auto-saved) |

## 8. Quickest review path

**Option A — live deployment:** open the URL in §3, click **Alice** → open the sample doc → try the toolbar → *Share* → sign out → click **Bob** → see it under *Shared with you* → sign out → **Carol** → read-only view. Then *Import file* with `samples/demo-import.docx`.

**Option B — local, zero services (3 commands):**

```bash
npm run setup && npm run seed && npm run build && npm start
# → http://localhost:4000
```

**Verify my claims:** `npm test` (10 tests) · screenshots in `docs/screenshots/` · test walkthrough in README §"Step-by-step walkthrough".
