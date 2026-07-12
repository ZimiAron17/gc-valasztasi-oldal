# Groupchat Választási Iroda — Online Voting Platform

Full-stack voting application built on top of the existing `index.html` / `style.css` design. Vanilla JS frontend (no build step, no framework) served by a Node.js/Express backend, with SQLite (via Prisma ORM) for storage — swappable to MySQL/PostgreSQL later by changing one line in `schema.prisma`.

## Architecture

```
online-voting-app/
├── public/                     # static frontend — served directly by Express
│   ├── index.html, style.css   # original site, design preserved & extended
│   ├── assets/                 # logo etc.
│   ├── js/
│   │   ├── api.js              # fetch wrapper: cookie auth + CSRF header
│   │   ├── auth.js             # session helpers (requireAuth, requireRole, ...)
│   │   ├── nav.js               # renders the login-state-aware header corner
│   │   ├── ui.js                 # alert boxes, confirm modal, formatting helpers
│   │   └── pages/                # one script per HTML page
│   ├── login.html, profile.html, elections.html,
│   │   vote-election.html, vote-referendum.html,
│   │   candidate-apply.html, results-live.html,
│   │   results-history.html, results-history-detail.html
│   └── admin/
│       ├── dashboard.html, users.html, elections.html, candidate-requests.html
├── server/
│   ├── prisma/
│   │   ├── schema.prisma       # full data model (see below)
│   │   ├── seed.js             # creates ADMIN/USER roles + first admin account
│   │   └── database/           # SQLite file lives here (dev.db)
│   ├── src/
│   │   ├── config/env.js
│   │   ├── lib/prisma.js
│   │   ├── middleware/         # auth (JWT+RBAC), csrf, validate, upload, rateLimit, errorHandler
│   │   ├── routes/ + controllers/
│   │   ├── utils/              # jwt, password, idGenerator, electionStatus, scoring
│   │   ├── jobs/archiveElections.js   # cron: auto-closes & archives expired elections
│   │   ├── app.js, index.js
│   │   └── uploads/            # party logos
│   ├── package.json
│   └── .env.example
└── README.md
```

No bundler and no TypeScript build step: every backend file is plain CommonJS `require()`, every frontend file is a `<script>` tag loaded directly by the browser. `npm run dev`/`npm start` just runs `node src/index.js`.

## Data model

- **Role** / **User** — roles are a real table (not a hardcoded enum) so more can be added later. Users can *only* be created by an admin (`POST /api/users`): the server auto-generates the public-facing ID (`AA000-000` format) and a temporary password, both shown to the admin once. The temp password stays visible on the admin's Users page (`tempPasswordPlain` column) only until the user completes their first login and sets their own password — the endpoint that does that (`POST /api/auth/change-password`) nulls it out.
- **Election** / **ElectionCandidate** / **Vote** — live elections. `Election.type` is `STANDARD` or `PRESIDENTIAL`. `Vote` has a `list` column (`SINGLE` | `A` | `B`) with a `@@unique([userId, electionId, list])` constraint — this is what makes "one vote per election" (STANDARD) or "one vote per list, two lists total" (PRESIDENTIAL) an actual database guarantee, not just application logic.
- **CandidateRequest** — a user's application to run in a specific election. Admin approve/reject; approving auto-creates the matching `ElectionCandidate` row, so only approved applicants can ever appear on a ballot.
- **Referendum** / **ReferendumOption** / **ReferendumVote** — the "népszavazás" system: an arbitrary number of answer options, most votes wins, no party branding.
- **ArchivedElection** / **ArchivedElectionCandidate** — elections entered directly by an admin as a historical record, with hand-typed vote counts (percentages/scores computed automatically). Kept as a separate model from `Election` so this manual-entry path can never touch live voting data.
- Live elections don't get copied into `ArchivedElection` when they close — the cron job just flips `Election.archived = true` and leaves the real `Vote` rows in place, so the original history stays intact and auditable. `Korábbi választások` (the history page) merges both sources (archived live elections + manually-recorded ones + archived referendums) into one list.

## The presidential ("Elnökválasztás") system

Every voter may cast one vote on **List A** and one on **List B**; both lists show the same candidates. Each list has an admin-adjustable multiplier (`Election.multiplierListA` / `multiplierListB`, default 4 / 1). Final score per candidate:

```
score = votesOnListA * multiplierListA + votesOnListB * multiplierListB
```

Highest score wins. A candidate can never vote for themselves — enforced server-side in `POST /api/vote` (`server/src/controllers/vote.controller.js`), not just hidden in the UI.

## Security

- **Auth**: JWT stored in an **httpOnly** cookie (not `localStorage`), so it can't be read by injected/XSS'd JS.
- **CSRF**: because the JWT lives in a cookie, state-changing requests need proof they came from our own frontend — a double-submit CSRF cookie + `x-csrf-token` header, implemented from scratch in `middleware/csrf.js` (no third-party CSRF package, so its exact behavior is fully auditable).
- **Passwords**: bcrypt, configurable cost via `BCRYPT_SALT_ROUNDS`.
- **Input validation**: Zod schemas on every mutating endpoint.
- **SQL injection**: not reachable — all queries go through Prisma's parameterized query builder.
- **XSS**: every page renders user-controlled strings through `UI.escapeHtml()` before inserting into the DOM; Content-Security-Policy set via Helmet restricts script sources to `'self'` + the Chart.js CDN.
- **Rate limiting**: general API limiter + a stricter one on `/api/auth/login` and `/api/vote`.
- **RBAC**: `requireRole('ADMIN')` middleware on every admin-only route.

## Getting started

### Prerequisites
Node.js 20+ (no separate database server needed — SQLite is a file).

### Setup

```bash
cd server
cp .env.example .env        # edit JWT_SECRET, CSRF_SECRET, ADMIN_* before real use
npm install
npx prisma migrate dev --name init    # creates server/prisma/database/dev.db
npm run seed                          # creates ADMIN/USER roles + first admin account
npm run dev                           # starts on http://localhost:3000
```

Open **http://localhost:3000** — the API and the static frontend are served by the same Express process, so there's nothing else to start. Log in with the seeded admin account (`ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`) to reach `/admin/dashboard.html`.

### Moving off SQLite later

Change two things in `server/prisma/schema.prisma`:
```prisma
datasource db {
  provider = "mysql"        // or "postgresql"
  url      = env("DATABASE_URL")
}
```
then point `DATABASE_URL` at the new database and run `npx prisma migrate deploy`. No application code changes.

## API overview

Routes are grouped under `/api/*` by resource (the prompt's examples — `POST /login`, `POST /users`, ... — map onto these):

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/auth/csrf-token` | — | Issues a CSRF cookie + token (call before any POST/PUT/PATCH/DELETE) |
| POST | `/api/auth/login` | — | Log in, sets the JWT cookie |
| POST | `/api/auth/logout` | User | Clears the session |
| GET | `/api/auth/me` | User | Current user |
| POST | `/api/auth/change-password` | User | Required on first login (temp password → real password) |
| GET/POST | `/api/users` | Admin | List / create users (ID + temp password auto-generated) |
| GET/POST/PUT/DELETE | `/api/elections[/:id]` | Admin for writes | Live STANDARD/PRESIDENTIAL elections |
| POST/DELETE | `/api/elections/:id/candidates[/:candidateId]` | Admin | Add/remove a candidate directly |
| GET/POST/PUT/DELETE | `/api/archived-elections[/:id]` | Admin for writes | Manually-recorded historical elections |
| GET/POST/PUT/DELETE | `/api/referendums[/:id]` | Admin for writes | Referendums |
| POST | `/api/referendums/:id/vote` | User | Cast a referendum vote |
| POST | `/api/candidate-request` | User | Apply to run in an election |
| GET | `/api/candidate-request` | User (own) / Admin (all) | List applications |
| PATCH | `/api/candidate-request/:id` | Admin | Approve / reject |
| POST | `/api/vote` | User | Cast an election vote (`list: "A"\|"B"` required for PRESIDENTIAL) |
| GET | `/api/vote/status/:electionId` | User | Has this user already voted? |
| GET | `/api/results/current` | — | All currently active elections + referendums, with live tallies |
| GET | `/api/results/election/:id` / `/api/results/referendum/:id` | — | Single-item results |
| GET | `/api/results/history` | — | Merged summary list for "Korábbi választások" |

## A note on verification

This was built without a working Node.js/npm installation on the machine it was written on, so the usual "install, build, run, click through it" verification loop wasn't possible here — everything was checked by careful manual code review instead (import paths, route wiring, Prisma relation names, the vote-uniqueness constraint logic, etc.). Run through `npm install` → `prisma migrate dev` → `npm run seed` → `npm run dev` and exercise each flow (register a user as admin, log in with the temp password, force-change it, apply as a candidate, approve it, vote, watch live results, let an election expire and confirm it archives) before treating this as production-ready.
