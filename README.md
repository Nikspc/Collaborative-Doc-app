# CollabDocs

A lightweight, Google Docs–inspired collaborative document editor built on the **MERN stack** (MongoDB/Mongoose, Express, React, Node) with a **TipTap** rich-text editor.

Built as a timeboxed assignment with deliberate scope: rich editing, file import, role-based sharing, and reliable persistence — done properly rather than shallow coverage of everything Google Docs does.

---

## What it does

| Capability | Details |
|---|---|
| **Create / rename / edit / save** | Create documents from the dashboard, rename inline, rich-text edit in the browser. Auto-saves ~800 ms after you stop typing; every document reopens with formatting intact. |
| **Rich-text formatting** | Bold, italic, underline, H1/H2/H3 headings, bulleted lists, numbered lists, undo/redo, inline code, quotes, horizontal rule (TipTap + StarterKit + Underline). |
| **File upload → document** | Import a **`.txt`**, **`.md`**, or **`.docx`** file as a brand-new editable document. Formatting is converted (Markdown syntax, and for `.docx` headings/bold/lists via mammoth) — not just dumped as plain text. |
| **Attachments** | Upload any file (≤10 MB by default) onto a document, list it, download it, delete it (owner only). Downloads are access-checked. |
| **Sharing** | Every document has an owner. The owner shares with another user by username as **viewer** (read-only) or **editor** (can edit, can't share/delete). Viewers see a read-only editor with a lock banner. The dashboard visibly separates **Owned by you** vs **Shared with you**, with role badges on every card. |
| **Persistence** | Documents, content HTML, sharing grants, and attachments survive refresh and server restarts. Two interchangeable stores: the built-in local JSON file store (default — zero setup) or **MongoDB via Mongoose** (set `MONGODB_URI`). |
| **Auth** | Lightweight JWT auth with bcrypt-hashed passwords. Three seeded demo accounts + quick-login buttons so reviewers can test sharing in seconds. |

---

## Quick start (3 commands, ~2 minutes)

Requires **Node 18+** (tested on Node 24) and npm. No database, no paid services, no API keys.

```bash
cd collaborative-docs
npm run setup     # installs server/ and client/ dependencies
npm run seed      # creates demo users + a sample shared document
npm run build     # builds the React client
npm start         # serves the whole app on http://localhost:4000
```

Open **http://localhost:4000** and click a demo account (no typing needed):

| User | Password | Role in the sample doc |
|---|---|---|
| `alice` | `password123` | Owner |
| `bob` | `password123` | Editor (shared by alice) |
| `carol` | `password123` | Viewer (shared by alice) |

> You can also create your own account from the sign-up tab.

### Development mode (hot reload, optional)

```bash
npm run dev:server   # terminal 1 → API on :4000 (node --watch)
npm run dev:client   # terminal 2 → Vite dev server on :5173, proxies /api to :4000
```

Open http://localhost:5173 in dev mode.

---

## Step-by-step walkthrough of a fresh run

1. **Clone / unzip the project**, then in the `collaborative-docs/` folder run `npm run setup`. This installs `server/` (Express, Mongoose, JWT, multer, mammoth, vitest) and `client/` (React, Vite, TipTap).
2. **`npm run seed`** creates users `alice`, `bob`, `carol` (all `password123`) and one sample document *"Welcome to CollabDocs"* owned by alice, shared to bob as editor and carol as viewer. Safe to re-run — it's idempotent.
3. **`npm run build`** bundles the React client into `client/dist/`. The Express server serves this build, so the whole product runs on one port.
4. **`npm start`** starts the API + web app on `http://localhost:4000`. Data lives in `server/data/db.json`; attachments in `server/uploads/`.
5. **Sign in as alice** (quick-login button). The dashboard shows the sample doc under **Owned by you** with an *Owner* badge.
6. **Open the document**, try the toolbar (bold, italic, underline, H1–H3, lists), type something. The top bar shows *Saving… → Saved HH:MM*.
7. **Refresh the page (F5)** — you stay logged in and your edit + formatting are still there.
8. **Share**: click *Share*, enter `bob`, choose *Can edit*, click *Add* (try as viewer too). You can remove access from the same dialog.
9. **Import a file**: back on the dashboard, click *Import file* and pick one of the samples in `samples/` (`demo-import.md`, `demo-import.docx`, `meeting-notes.txt`). It opens as a new editable document with its formatting converted. (You can also append an import to an existing document via the API: `POST /api/documents/import?docId=…`.)
10. **Attachments**: inside any document, click *Attachments → Upload attachment* (any file ≤10 MB), then *Download* it back.
11. **Sign out, sign in as bob** — the document appears under **Shared with you** with a green *Can edit* badge, and bob can edit and save it.
12. **Sign out, sign in as carol** — the document appears with an amber *Can view* badge, the toolbar is disabled, and the footer shows a read-only banner.
13. **Rename / delete**: edit the title in the top bar (auto-saves); *Delete* (owner only) removes the document.

---

## Command reference

Run from the project root `collaborative-docs/`:

| Command | What it does |
|---|---|
| `npm run setup` | Install dependencies in `server/` and `client/` |
| `npm run seed` | Create demo users + sample document (idempotent) |
| `npm run build` | Build the React client to `client/dist/` |
| `npm start` | Serve API + built client on `PORT` (default 4000) |
| `npm run dev:server` | API with auto-reload (`node --watch`) |
| `npm run dev:client` | Vite dev server on :5173 (proxies `/api`) |
| `npm test` | Run the server test suite (Vitest + Supertest, 10 tests) |
| `npm --prefix server install` etc. | Target a specific package directly if preferred |

### Tests

```bash
npm test
```

10 integration tests run against the real Express app and JSON store (in a temp dir): auth (register/login/bad password/duplicate/401), document create/rename/persistence, share enforcement (editor can write, viewer gets 403, strangers get 403), revoke access, `.txt` import, `.docx` import with formatting, unsupported-file rejection, and attachment upload/list/download with access checks.

---

## Supported file types (stated clearly in the UI too)

- **Import into a new document:** `.txt`, `.md` (`.markdown`), `.docx`
- **Attachments:** any file up to 10 MB (`MAX_UPLOAD_MB` env var)

## Configuration (all optional)

Copy `server/.env.example` to `server/.env` if you want to change defaults:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | Server port |
| `JWT_SECRET` | `dev-secret-change-me` | Set a real secret in production |
| `MONGODB_URI` | *(empty)* | Empty → local JSON file store. Set → MongoDB via Mongoose |
| `DATA_DIR` | `server/data` | JSON store location |
| `UPLOADS_DIR` | `server/uploads` | Attachment storage |
| `MAX_UPLOAD_MB` | `10` | Upload size limit |

### Using MongoDB instead of the JSON store

```bash
MONGODB_URI="mongodb://127.0.0.1:27017/collabdocs" npm run seed
MONGODB_URI="mongodb://127.0.0.1:27017/collabdocs" npm start
```

Both storage backends implement the same interface (`server/src/db/`), so no other code changes. The JSON store is the default so reviewers need **zero database setup**.

---

## API overview

All `/api/documents` routes require `Authorization: Bearer <token>`.

| Method & path | Access | Purpose |
|---|---|---|
| `POST /api/auth/register` | public | Create account → token |
| `POST /api/auth/login` | public | Sign in → token |
| `GET /api/auth/me` | auth | Current user |
| `GET /api/users?q=` | auth | Search usernames (share autocomplete) |
| `GET /api/documents` | auth | Docs I own + docs shared with me (with `access` field) |
| `POST /api/documents` | auth | Create document |
| `POST /api/documents/import[?docId=]` | auth | Import .txt/.md/.docx as new doc, or append to `docId` (editor+) |
| `GET /api/documents/:id` | owner/editor/viewer | Fetch document + your access level |
| `PATCH /api/documents/:id` | owner/editor | Rename and/or update content |
| `DELETE /api/documents/:id` | owner | Delete document |
| `POST /api/documents/:id/share` | owner | Grant `{username, role: 'viewer'\|'editor'}` |
| `DELETE /api/documents/:id/share/:username` | owner | Revoke access |
| `GET/POST /api/documents/:id/attachments` | viewer+ / editor+ | List / upload attachments |
| `GET /api/documents/:id/attachments/:attId/download` | viewer+ | Access-checked download |
| `DELETE /api/documents/:id/attachments/:attId` | owner | Delete attachment |
| `GET /api/health` | public | Health check |

Errors are consistent `{ "error": "message" }` JSON with proper status codes (400/401/403/404/409/413).

---

## Deployment

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for one-click steps on Render's free tier (a `render.yaml` blueprint is included) and notes on free MongoDB Atlas. The app is a single Node service + static client, so any Node host works.

## Screenshots

Real captures from the running app in [`docs/screenshots/`](docs/screenshots/) — login, dashboard (owned vs shared), editor, share dialog, attachments, saved state, and a `.docx` import.

## More documents

- **[ARCHITECTURE.md](ARCHITECTURE.md)** — priorities, data model, decisions and trade-offs
- **[AI_WORKFLOW.md](AI_WORKFLOW.md)** — which AI tools were used, what was changed/rejected, and how correctness was verified
- **[SUBMISSION.md](SUBMISSION.md)** — exactly what is included in this submission
- **[samples/](samples/)** — sample files for the import and attachment flows (`demo-import.md`, `demo-import.docx`, `meeting-notes.txt`)
