# AI Workflow Note

## Which AI tools I used

**Arena.ai Agent Mode** as the primary coding agent for this build: it scaffolded the repo, wrote most of the implementation (Express routes, storage layer, React components, tests), and drafted this documentation under my direction. I drove it with the assignment brief, a fixed set of constraints (MERN stack, no paid services, zero-setup local run), and review of every output — the agent proposed, I verified and corrected.

I used it in an "agent" loop rather than chat-and-paste: it ran installs, executed the test suite, started the server, curled the API and drove a headless browser to take screenshots, then fixed what failed. That tight verify-loop (run → observe → fix) is where the leverage was, not the raw code generation.

## Where AI materially sped up the work

1. **Boilerplate with zero design value** — Express route skeletons, multer wiring, Mongoose schemas, Vite config, JWT middleware. This is ~1–1.5 hours of typing compressed into minutes.
2. **The storage abstraction** — one interface, two backends (JSON file store + Mongoose). Writing both implementations of the same 12 methods by hand is tedious; specifying the interface and letting the agent fill in both, then testing one against the other's contract, was fast.
3. **The dependency-free Markdown → HTML converter** — tedious edge cases (`escapeHtml` ordering, list grouping) that the agent wrote in one pass and I verified against real imports.
4. **Test scaffold** — the agent wrote the full Supertest suite; I specified *what* to assert (access enforcement, not just happy paths) because that's the judgement part.
5. **CSS** — a clean, consistent stylesheet in one pass. Low risk, high tedium.
6. **These docs** — first drafted by the agent from the actual code and test outcomes, then edited by me for accuracy.

## What AI-generated output I changed or rejected

Concrete examples from this build (all caught by running things, not by reading):

| AI output | What was wrong | What I did |
|---|---|---|
| `multer@1.4.5` (initial install) | npm flagged known vulnerabilities in 1.x | **Rejected** → upgraded to `multer@2.5.0` before writing a line of upload code against it |
| File-store wiring in `db/index.js` | Assigned the module (`{init, api}`) as the store instead of the API object → every request 500'd with `store.getUserByUsername is not a function` | **Fixed** after the test suite went 9/9 red — proof tests catch wiring bugs, not just logic bugs |
| `getAttachment` in both stores | Returned public metadata only; download route 500'd because the internal `storedName` was missing | **Fixed** in both backends, re-ran tests to green |
| `.docx` import via `mammoth.extractRawText` | Flattened a heading-and-list document into plain paragraphs. Tests passed; **the screenshot showed the problem** — formatting was lost on import | **Rejected the approach** → rewrote with `mammoth.convertToHtml` + an allow-list sanitizer (`docxHtmlToEditorHtml`) so headings/bold/lists survive, added a dedicated test, re-captured the screenshot to confirm |
| Test file had a sloppy block registering throwaway users | Sloppy, confusing | **Cleaned up** during review |
| `dotenv` loading | Worked from `server/` but silently ignored `.env` when started from the repo root | **Fixed** to resolve `server/.env` relative to the config file |

The pattern: I treated AI output as a **draft from a fast junior developer** — plausible, usually right, occasionally wrong in ways that only surface at runtime. Nothing was accepted because it "looked right".

## How I verified correctness, UX quality, and reliability

1. **Automated tests (10, Vitest + Supertest)** against the real Express app over HTTP, asserting the security-relevant behaviour: viewer PATCH → 403, stranger GET → 403, revoked share disappears from the list; plus persistence across reads, `.txt`/`.docx` import content, unsupported-file rejection (400), attachment upload → list → download round-trip with stranger-denied. `npm test` is the regression gate after every change.
2. **Live API smoke tests**: curl against the running server for each flow — login, document list as alice/bob, share visibility, `.md`/`.docx`/`.txt` imports inspected as raw HTML, cleanup.
3. **Real browser verification**: a Playwright script (`scripts/screenshots.mjs`) drove the built app end to end — quick-login, dashboard, open doc, toolbar edit, share dialog, attachments, sign out, second user — and saved screenshots. These weren't decoration: the `.docx` flattening bug above was caught by *looking* at these images. A second script verified the import-then-rename flow with the real file picker.
4. **Persistence check**: edited a document, restarted the server process entirely, re-fetched — content and formatting intact.
5. **Contract check between backends**: the JSON store and Mongoose store implement the same 12-method interface and both return the same `publicDoc` shape; the test suite runs against the JSON store (zero deps), and the Mongo path was reviewed line-by-line against the same contract.
6. **UX quality pass**: screenshots reviewed for layout, empty states, error boxes, role banners, and disabled states for viewers; save-state indicator observed transitioning *Saving… → Saved*.

## My judgement calls the AI did not make

- **Scope**: cutting real-time co-editing, comments, version history, and PDF export decisively, and documenting them as "next" instead of half-building them.
- **The storage decision**: JSON store as default (reviewer-friction-optimal) but a real Mongoose path behind the same interface (platform-optimal) — and labelling the trade-off honestly in ARCHITECTURE.md.
- **Save semantics**: debounced last-write-wins with visible save state, rather than faking conflicts or concurrency.
- **Access model**: one `getAccess` function as the single source of truth, enforced server-side; UI affordances are cosmetic on top.
- **Acceptance bar**: nothing declared done until it was run — tests green, server restarted, browser driven.
