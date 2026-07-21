# CodeSync

A real-time collaborative code editor: write code together, chat, run it, and pick up where
you left off — with or without an account.

> **Status:** feature-complete through Phase 4 (production readiness). Auth and MongoDB
> persistence are implemented and tested against an in-memory fallback and mocked services in
> this development environment, but have **not** been exercised against a real MongoDB
> instance, a real Judge0 instance, or an actual Vercel/Render/Atlas deployment — see
> [Verification status](#verification-status) for exactly what that means before you rely on it.

---

## Features

- **Real-time collaborative editing** — Monaco-based editor, last-write-wins sync, cursor
  position preserved across remote updates.
- **Room-based sessions** — shareable room IDs, no account required to create or join one.
- **Live chat** with join/leave system messages and history for late joiners.
- **Language & theme sync** — 7 languages, dark/light themes, synced instantly across everyone
  in the room, restored automatically on reconnect or for late joiners.
- **Code execution** via Judge0 — run JS/Python/Java/C/C++/Go with stdin, see stdout/stderr/
  compile errors, execution time, and memory usage. One job at a time per room.
- **File management** — upload, download, start a new file, clear the editor (with
  confirmation), all synced to the room like a normal edit.
- **Code formatting** for JS/TS via Prettier, cursor-preserving.
- **Keyboard shortcuts** — Ctrl/Cmd+Enter to run, Ctrl/Cmd+S to download, Ctrl/Cmd+Shift+C to
  clear the console.
- **Resilience** — reconnect handling, a local draft safety net during outages, graceful
  degradation if the database or Judge0 is unreachable (the app keeps working, just without
  persistence or execution respectively).
- **Optional accounts** — register/login (JWT + bcrypt), a dashboard of recent rooms, and
  saved language/theme preferences that seed new rooms automatically. Entirely additive:
  anonymous usage works exactly as it always has.

## Architecture

```
┌─────────────┐        Socket.IO         ┌──────────────┐        HTTP        ┌───────────────┐
│   Browser   │◄────────────────────────►│   Express +  │◄───────────────────►│  Judge0        │
│  (React +   │                          │  Socket.IO   │                     │  (execution)   │
│   Vite)     │◄────────────────────────►│   server     │◄───────────────────►│  MongoDB Atlas │
└─────────────┘        REST (auth,       └──────┬───────┘        Mongoose     │  (optional)    │
                        dashboard)               │                             └───────────────┘
                                                  │ in-memory room state
                                                  │ (source of truth while
                                                  │  the process is alive)
                                                  ▼
                                          per-room Map<roomId, Room>
```

- **Live collaboration state is in-memory**, not the database — Socket.IO handlers
  (`server/sockets/`) read/write a `Map` in `roomService.js`. This is deliberate: it's fast,
  simple, and was the whole architecture through Phases 1-3.
- **MongoDB is a snapshot layer on top of that**, not a replacement for it. Room state is
  periodically (debounced) persisted so a server restart can rehydrate a room on the next
  `join-room` for it. If `MONGO_URI` isn't set, this layer no-ops entirely and the app behaves
  exactly like Phases 1-3.
- **Auth is optional and additive.** Anonymous participants (the `clientId` mechanism from
  Phase 1) work identically whether or not anyone in the room is logged in. A logged-in user's
  JWT is passed as an optional field on `create-room`/`join-room`; an invalid or missing token
  just falls back to anonymous rather than rejecting anything.

See `server/README` inline code comments and the [Engineering notes](#engineering-notes) below
for the reasoning behind specific decisions (cursor sync, reconnect handling, the execution
lock, etc.) — there's a lot of hard-won detail there from earlier phases that's still accurate.

## Tech stack

**Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Monaco Editor, Socket.IO client,
Prettier (standalone, for formatting)

**Backend:** Node.js, Express, Socket.IO, Mongoose, bcrypt, jsonwebtoken

**External services:** Judge0 (code execution), MongoDB (optional persistence)

## Project structure

```
server/
  config/        env loading, MongoDB connection
  controllers/   HTTP handlers (health, auth, dashboard)
  models/        Mongoose schemas (User, Room)
  routes/        Express route definitions
  services/      domain logic - rooms, execution, users, persistence, Judge0 client
  sockets/       Socket.IO event handlers, one file per concern (rooms, chat, settings, execution)
  middleware/    auth middleware, error handler
  utils/         validators, JWT, password hashing, constants, logger

client/src/
  pages/         LandingPage, EditorPage, LoginPage, RegisterPage, DashboardPage
  components/    presentational + a few stateful pieces (editor, chat, execution panel, toolbar)
  hooks/         useRoomSession - owns all room state and server event listeners
  context/       SocketContext (one shared socket), AuthContext (token + user)
  utils/         session/draft persistence, file I/O, formatting, API client
```

## Installation (local development)

Two terminals, from the repo root:

```bash
# Terminal 1 — backend
cd server
npm install
cp .env.example .env   # defaults work out of the box, no external services required
npm run dev             # http://localhost:5000

# Terminal 2 — frontend
cd client
npm install
cp .env.example .env
npm run dev              # http://localhost:5173
```

Open `http://localhost:5173` in two tabs to try real-time sync. Nothing above requires
MongoDB or a Judge0 API key — the app runs fully in-memory by default, exactly as it did in
Phases 1-3. Set `MONGO_URI` (and, for reliable execution, a RapidAPI Judge0 key) to unlock
persistence.

## Environment variables

### Server (`server/.env`)

| Variable | Required | Default | Notes |
|---|---|---|---|
| `PORT` | no | `5000` | |
| `CLIENT_ORIGIN` | no | `http://localhost:5173` | Must match your frontend's origin exactly (CORS + Socket.IO). |
| `NODE_ENV` | no | `development` | |
| `ROOM_EMPTY_TTL_MS` | no | `300000` | Grace period before an empty room is deleted from memory. |
| `JUDGE0_BASE_URL` | no | `https://ce.judge0.com` | Public demo instance - rate-limited, fine for dev, not for production. |
| `JUDGE0_API_KEY` / `JUDGE0_API_HOST` | no | unset | Set both for a RapidAPI-hosted Judge0 instance. |
| `EXECUTION_TIMEOUT_MS` | no | `15000` | |
| `MONGO_URI` | no | unset | Leave unset for in-memory-only mode. |
| `JWT_SECRET` | **yes, in production** | insecure dev default | The server logs an error at startup if this is still the default in `NODE_ENV=production`. |
| `JWT_EXPIRES_IN` | no | `7d` | |
| `BCRYPT_SALT_ROUNDS` | no | `10` | |
| `ROOM_INACTIVE_CLEANUP_MS` | no | 30 days | How long an inactive room stays in the database before being purged. |

### Client (`client/.env`)

| Variable | Required | Default |
|---|---|---|
| `VITE_SERVER_URL` | no | `http://localhost:5000` |

See `.env.production.example` in both folders for a filled-in production template.

## Deployment

This has **not** been deployed from this environment (no external network access to Vercel/
Render/Railway/Atlas here) - the steps below are accurate setup instructions, not a report of
an actual deployed instance. Treat this as a guide, and budget time to debug the first real
deploy the way you would for any new setup.

### 1. MongoDB Atlas (database)

1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas).
2. Database Access → add a user with a strong password.
3. Network Access → allow access from your backend host's IP (or `0.0.0.0/0` to start; tighten
   later).
4. Get the connection string (Connect → Drivers), and set it as `MONGO_URI` on your backend
   host. Append a database name, e.g. `.../codesync?retryWrites=true&w=majority`.

### 2. Backend (Render or Railway)

1. New Web Service, pointed at the `server/` directory of this repo.
2. Build command: `npm install`. Start command: `npm start`.
3. Set every variable from `server/.env.production.example` (real values, not the placeholders).
4. In particular: `CLIENT_ORIGIN` must be your **exact** Vercel URL once you have it (step 3),
   and `JWT_SECRET` must be a real random string - generate one with
   `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
5. For Judge0 in production, use a RapidAPI-hosted instance (`JUDGE0_API_KEY`/`JUDGE0_API_HOST`)
   rather than the public `ce.judge0.com` demo, which is rate-limited and not meant for
   sustained use.

### 3. Frontend (Vercel)

1. New Project, pointed at the `client/` directory.
2. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
3. Set `VITE_SERVER_URL` to your deployed backend's URL from step 2.
4. Once deployed, go back to step 2 and update `CLIENT_ORIGIN` on the backend to match this
   Vercel URL exactly, then redeploy the backend (CORS and Socket.IO will reject requests from
   an origin that doesn't match).

### A note on scaling beyond one backend instance

Live room state lives in a single process's memory (see [Architecture](#architecture)). This
is fine for one backend instance. If you ever run multiple instances behind a load balancer,
two people in the "same" room could land on different instances and never see each other -
Socket.IO's room broadcasting only works within one process's connections. Fixing that needs a
Socket.IO Redis adapter (for cross-instance broadcast) and moving live room state out of
process memory - a real architectural change, intentionally out of scope for this phase per
the brief ("do not redesign... unless necessary").

## Screenshots / demo

Not included. This environment has no browser available to actually run the app and capture
real screenshots or a demo recording - anything here would be fabricated. If you'd like these
for the README, the cleanest path is running the app locally (see Installation above) and
capturing them yourself; happy to help polish the README around real screenshots once you have
them.

## Verification status

Being specific about what was and wasn't actually exercised, consistent with how earlier
phases handled Judge0's network restriction in this sandbox:

**Fully tested, live, in this environment:**
- Real-time collaboration (editing, chat, language/theme sync, presence, refresh/reconnect) -
  scripted Socket.IO tests against a running server, every phase.
- Code execution *orchestration* (locking, broadcast, status transitions, error handling) -
  tested against a mocked `judge0Service`, since `ce.judge0.com` is blocked by this sandbox's
  network egress rules (`host_not_allowed`). The one real request made to it in Phase 3
  confirmed the failure path is handled gracefully end-to-end, but a real successful execution
  has not been observed here.
- Auth (register/login/logout/me/preferences, expired/invalid/missing token handling,
  duplicate email/username rejection) - tested via real HTTP requests to a running server, in
  the in-memory fallback mode.
- Graceful degradation when MongoDB is unreachable - tested by pointing `MONGO_URI` at a
  closed port and confirming the server logs the failure and keeps serving requests (including
  auth, via the in-memory fallback) rather than crashing.
- Dashboard, room-ownership tagging, and preference-seeded room creation - tested end-to-end
  against the in-memory fallback.

**Not tested here (no path to do so in this sandbox):**
- Anything against a real MongoDB instance (Atlas or otherwise) - `fastdl.mongodb.org` and
  Atlas are both unreachable from here, and there's no `mongod` binary available via the
  package manager either. The Mongoose schemas and queries are implemented and reviewed, but
  the actual wire behavior against real MongoDB is unverified.
- A real, successful Judge0 execution end-to-end.
- The actual deployed application (Vercel/Render/Atlas) - see Deployment above.
- Anything requiring a real browser: visual responsive-design verification, click-through UX,
  keyboard shortcut feel, screenshots/demo.

If you have MongoDB and Judge0 access wherever you run this next, those are the two things
most worth manually verifying before calling Phase 4 done.

## Future improvements

- Redis-backed Socket.IO adapter + externalized room state, to scale past one backend instance.
- Operational Transformation or CRDTs for true concurrent-edit merging (explicitly deferred
  since Phase 2).
- Token refresh flow (currently a 7-day JWT with no refresh; expiration just logs the user out).
- Room-level access control (private rooms, invite-only).
- Automated end-to-end browser tests (Playwright/Cypress) - everything in this project has
  been tested at the Socket.IO/HTTP layer; a real browser test suite would catch the class of
  bugs that only show up in actual DOM/React rendering.

---

## Engineering notes (Phases 1-3 development history)

Preserved from earlier phases - detailed rationale for cursor sync, reconnect handling,
the execution lock, and other tricky bugs fixed along the way. Still accurate; the code
it describes hasn't changed in this phase except where explicitly noted above.

# CodeSync — Real-Time Collaborative Code Editor

Phase 1 MVP: multiple users join a room, edit code together via Monaco, and see live
join/leave/participant updates over Socket.IO.

## Stack

- **Client:** React + Vite, Tailwind CSS v4, React Router, Monaco Editor, Socket.IO client
- **Server:** Node.js, Express, Socket.IO, in-memory room store

## Running locally

Two terminals, from the repo root:

```bash
# Terminal 1 — backend
cd server
npm install
cp .env.example .env   # already provided, defaults are fine for local dev
npm run dev             # http://localhost:5000

# Terminal 2 — frontend
cd client
npm install
npm run dev              # http://localhost:5173
```

Open `http://localhost:5173` in two browser tabs to try real-time sync.

## Architecture

### Backend (`/server`)

```
config/      environment loading
controllers/ HTTP handlers (health check)
routes/      Express route definitions
services/    roomService.js — the single source of truth for room state (in-memory Map)
sockets/     Socket.IO connection wiring + room event handlers
middleware/  Express error handler
utils/       AppError, logger, input validators
```

Design decisions:

- **In-memory room store.** Phase 1 has no persistence requirement, and a `Map<roomId, Room>`
  keeps the service layer trivial to reason about. `roomService` is the only module that
  touches this state — sockets never mutate rooms directly.
- **AppError + centralized handling.** Both the Express error middleware and a
  `withErrorHandling` wrapper around each socket listener catch `AppError` and turn it into a
  consistent `{ code, message }` shape sent to the client. Unexpected errors are logged
  server-side and never leak internals to the client.
- **Socket room membership tracks state on `socket.data`.** Each socket stores its
  `roomId`/`username` once joined, so `code-change` can verify the sender actually belongs to
  the room before broadcasting, and `disconnect` can find the right room to clean up without a
  separate lookup table.
- **Auto-cleanup of empty rooms.** `roomService.removeParticipant` deletes a room once its
  participant map is empty, so abandoned rooms don't leak memory.
- **Duplicate usernames are scoped per-room**, not global, since two different rooms with a
  "Sam" in each is a fine outcome.

### Frontend (`/client/src`)

```
pages/       LandingPage (create/join), EditorPage (the actual editor)
components/  Presentational pieces: Avatar, ConnectionStatus, RoomIdChip,
             ParticipantsSidebar, ToastStack, CodeTypewriter (landing hero)
context/     SocketContext — one shared Socket.IO client for the app's lifetime
hooks/       useRoomSession — owns all room state and the server event listeners
services/    socket.js — lazy singleton Socket.IO client instance
utils/       presenceColor.js — deterministic username -> color/initials mapping
```

Design decisions:

- **One socket, one hook.** `SocketProvider` creates a single Socket.IO client for the whole
  app; `useRoomSession` is the only place that listens for room events, so state never gets
  duplicated across components.
- **URL reflects room state.** Creating a room navigates to `/editor` and the URL is rewritten
  to `/editor/:roomId` once the server assigns an ID (via `history.replace`, no extra
  navigation entry). Refreshing or sharing that link re-joins the same room, prompting for a
  display name if one isn't already known.
- **Remote vs. local edits.** A ref flag distinguishes an editor `onChange` fired by an
  incoming `code-updated` event from one fired by local typing, so remote updates don't get
  echoed back to the server.
- **Presence color system (the signature UI element).** Each username deterministically maps
  to one of eight accent colors, used consistently for their avatar initials, sidebar dot, and
  toast accent — so "who's editing" stays visually traceable everywhere they show up, without
  needing a shared color-assignment round trip through the server.

## Socket event contract

| Direction | Event | Payload |
|---|---|---|
| C → S | `create-room` | `{ username, clientId, initialCode? }` |
| C → S | `join-room` | `{ roomId, username, clientId }` |
| C → S | `code-change` | `{ roomId, code }` |
| C → S | `leave-room` | `{ roomId }` |
| C → S | `send-message` | `{ roomId, text }` |
| C → S | `change-language` | `{ roomId, language }` |
| C → S | `change-theme` | `{ roomId, theme }` |
| S → C | `room-created` | `{ roomId, code, language, theme, participants, messages }` |
| S → C | `room-joined` | `{ roomId, code, language, theme, participants, messages }` |
| S → C | `code-updated` | `{ code }` |
| S → C | `participants-updated` | `{ participants }` — each participant: `{ socketId, username, isOwner }` |
| S → C | `user-joined` | `{ username }` |
| S → C | `user-left` | `{ username }` |
| S → C | `new-message` | `{ id, type: 'user'\|'system', username?, text, timestamp }` |
| S → C | `language-changed` | `{ language, changedBy }` |
| S → C | `theme-changed` | `{ theme, changedBy }` |
| S → C | `error` | `{ code, message }` |

## Sync strategy

Last-write-wins: the server holds the latest code string per room, and every `code-change`
overwrites it and broadcasts to everyone else. No OT/CRDT — acceptable for Phase 1 per spec,
and the natural place to introduce one later without touching the transport layer.

## What was verified

- Room creation, join, duplicate-username rejection, code broadcast, and leave/disconnect
  cleanup were all exercised against a running server with a scripted multi-client test before
  handoff.
- Both `npm run build` (client) and the server boot cleanly with no warnings.

## Not in Phase 1 (by design)

Operational transforms/CRDTs, authentication, persistence (MongoDB), and code execution
(Judge0) are explicitly deferred to later phases per the spec.

## Stabilization pass (post-Phase-1 bug fixes)

A round of testing surfaced five issues, all fixed:

1. **Code disappeared on refresh.** A refresh drops a client to 0 sockets for a moment; the
   server was deleting the room the instant it went empty, wiping `room.code` with it.
   Fixed by giving empty rooms a grace period (`ROOM_EMPTY_TTL_MS`, default 5 minutes) before
   deletion, cancelled the moment anyone rejoins.
2. **Participant list wrong after refresh.** The old and new sockets from a refresh could
   race (old disconnect vs. new join arriving in either order), sometimes tripping a
   duplicate-username rejection or leaving a phantom entry. Fixed with a persistent per-tab
   `clientId` (stored in `sessionStorage`, generated once via `crypto.randomUUID()`) — the
   server now recognizes "this is the same participant reconnecting" and swaps the stale
   socket entry for the new one instead of treating it as a new or conflicting user. A
   reconnect under the same `clientId` also no longer fires a spurious "user joined" toast.
3. **Room deleted too eagerly when everyone briefly disconnects.** Same root cause and fix as
   #1 — see `roomService.scheduleDeletion` / `clearScheduledDeletion`.
4. **Cursor jumped after typing.** The editor was a *controlled* Monaco (`value={code}` synced
   from React state on every keystroke), which makes `@monaco-editor/react` diff and reset the
   model on renders it doesn't fully control — the classic cause of cursor-jump bugs in
   collaborative editors. Rewrote it as `CollaborativeEditor` (uncontrolled): mounts once with
   `defaultValue`, and remote updates are applied imperatively via
   `model.pushEditOperations()` with the caret position explicitly saved and restored
   afterward (clamped to the new document bounds).
5. **Risk of recursive update loops.** Two independent guards now exist: server-side,
   `code-change` broadcasts only to `socket.to(roomId)` (never back to the sender); client-side,
   `CollaborativeEditor` sets an `applyingRemoteRef` flag around programmatic edits and swallows
   the resulting `onChange` so a remote update is never re-emitted as if it were local.

Also fixed along the way: navigating from `/editor` to `/editor/:roomId` after room creation
used to hit two different `<Route>` elements, which unmounted and remounted `EditorPage` —
silently firing a second `create-room` and creating a duplicate room. The route is now a single
`/editor/:roomId?` (optional param), so that URL update no longer remounts the page.

### Verified

Backend (scripted multi-client Socket.IO test, run against a live server): single-user refresh,
multi-user simultaneous refresh, rapid typing (50 fast edits), simultaneous typing from two
users, disconnect/reconnect after a real gap, and room-timeout deletion (with a shortened TTL
for the test run) — all passing, including confirming no update is ever echoed back to its own
sender.

Frontend: production build verified clean after the rewrite. The cursor-preservation logic
follows the standard pattern for uncontrolled collaborative Monaco editors (mount once,
imperative apply, explicit position restore); this repo's sandbox has no headless browser
available to drive an automated keystroke-level DOM test, so that specific piece is verified by
code review and the build passing rather than an automated UI test — worth a manual pass in a
real browser (two tabs, type in one while the other is mid-edit) before considering this fully
closed.

## Phase 2 — Collaboration & UX

Added on top of the stabilized Phase 1 base, same architecture, no rewrites:

- **Real-time chat** (`send-message` / `new-message`). Room-scoped, capped at the last 200
  messages server-side, sent to new joiners as part of `room-joined`/`room-created`. Unlike code
  sync, chat intentionally echoes to the sender (`io.to(roomId)`, not `socket.to(roomId)`) since
  people need to see their own message land. Join/leave produce real system messages from the
  server (not synthesized client-side) so they appear once, consistently, for everyone,
  including anyone who joins later and reads the history.
- **Language & theme sync** (`change-language` / `language-changed`, `change-theme` /
  `theme-changed`). Both live on the room object server-side, validated against a fixed
  whitelist (`utils/constants.js`), included in every `room-joined`/`room-created` snapshot —
  so a late joiner or a reconnecting participant picks up the current value automatically, no
  separate "sync my settings" step needed.
- **Room owner**: the first participant to join an empty room is the owner (covers both the
  original creator and, if a room was ever fully vacated and someone returns within the grace
  period, whoever comes back first). Surfaced as `isOwner` on each participant, shown as a
  crown in the sidebar.
- **Connection status** is a real 4-state machine in `SocketContext` (`connecting` /
  `connected` / `reconnecting` / `disconnected`), driven off Socket.IO's own `connect`,
  `disconnect`, `reconnect_attempt`, and `reconnect_failed` events — not inferred. Drops and
  restores also surface as toasts, and a manual "Retry" button appears once retries are
  exhausted.
- **Local autosave** (`utils/autoSave.js`, `localStorage`, throttled to ~1 write/3s). This is
  a read-only safety net, not an offline-editing feature: if the server hasn't responded within
  2.5s of attempting to join, whatever was last saved locally for that room is shown so a
  refresh during an outage doesn't look like data loss. The moment real server state arrives —
  `room-joined`, `room-created`, or any `code-updated` — it unconditionally overwrites the
  local draft. Server state can never be overwritten by a stale local one; it only ever flows
  the other direction, and only while nothing authoritative has arrived yet.
- **Duplicate-listener prevention**: all socket listeners are registered exactly once, in a
  single `useEffect` in `useRoomSession` whose dependency array only contains stable
  `useCallback`s and the singleton socket — so reconnects (handled by a *separate* effect keyed
  on `isConnected`) never re-subscribe them. This was a deliberate structural choice specifically
  to satisfy Feature 5's "prevent duplicate socket listeners after reconnecting."

### Verified

Backend (scripted Socket.IO tests against a live server, 26 checks total across two suites):
room creation with seeded initial code, default language/theme, owner assignment, chat echo to
sender, chat history for late joiners, language/theme broadcast and rejection of invalid
values, simultaneous editing from two users with no echo, refresh while chatting (history +
settings survive), refresh while editing (code survives), disconnect/reconnect after a real
gap, two independent tabs joining as distinct participants, 10 rapid join/leave cycles with no
server errors, and room-timeout deletion re-verified against the rewritten `roomService`.

Frontend: production build clean. As in Phase 1, there's no headless browser in this sandbox,
so UI-level concerns (chat auto-scroll, Enter/Shift+Enter behavior, theme toggle visuals,
mobile responsiveness of the tabbed side panel) are implemented per spec and reviewed in code
but not driven through an automated browser test — worth a manual pass, especially on a real
mobile viewport, before calling Phase 2 fully closed.

### Not done (out of scope per spec)

Collaborative cursor sync, Operational Transformation, and CRDTs are explicitly deferred past
Phase 2, per the brief.

