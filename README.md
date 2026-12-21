# Travio

Collaborative travel planner and budget manager (Software Engineering course project).
React + Vite client, Node.js + Express API, PostgreSQL on Supabase through Prisma 6.

## Setup (first time)

You need Node.js LTS and Git (`node -v`, `npm -v`, `git --version` should all print a version),
and the team's Supabase database password (ask in the group chat; never commit it).

```bash
git clone https://github.com/RokayaRadwan/Travio.git
cd Travio/server
npm install
cp .env.example .env          # Windows: copy .env.example .env
```

Open `server/.env` and fill in `DATABASE_URL` and `DIRECT_URL`. Copy both from the Supabase
dashboard: the project → **Connect** → **ORMs** → **Prisma**, then put the password in
place of `[YOUR-PASSWORD]`. Then:

```bash
npx prisma migrate deploy     # applies any migrations the shared database doesn't have yet
npx prisma generate           # builds the Prisma client for your machine
npm run seed                  # test users + a test trip (safe to rerun)
npm run dev                   # API on http://localhost:3000
```

In a second terminal:

```bash
cd Travio/client
npm install
npm run dev                   # open http://localhost:5173
```

After pulling changes that touch `server/prisma/`, run `npx prisma generate`. The database
itself is shared, so whoever merged the schema change has already migrated it.

## The shared database: rules

All three of us use **one** Supabase database, so anything you do to it, everyone sees.

- **Never** run `npx prisma migrate reset`, `npx prisma db push` or `migrate dev` with
  `--force`. They can wipe everyone's data. If Prisma ever asks "Do you want to reset the
  database?", answer **no** and ask in the group chat.
- **Changing the schema:** edit `schema.prisma` on your branch, then create the migration
  file without applying it: `npx prisma migrate dev --create-only --name <what-changed>`.
  Commit it in its own small PR. After the PR is merged, the person who merged it runs
  `npx prisma migrate deploy` once and posts in the group chat.
- Test data you create (trips, users, expenses) is visible to the others. Use your own
  test accounts, and never put real passwords or personal data in.
- Every table has Row Level Security turned on with no policies. That blocks Supabase's
  automatic REST API, which we don't use. Prisma is unaffected. New tables need the same
  line in their migration: `ALTER TABLE "Name" ENABLE ROW LEVEL SECURITY;`.

## Test logins

| Email | Password | Role in "Alexandria weekend" |
|---|---|---|
| organizer@travio.test | travio123 | Organizer |
| participant@travio.test | travio123 | Participant |
| admin@travio.test | travio123 | System administrator (admin area only, no trips) |

"Alexandria weekend" starts a week after you first run the seed, so proposals can still be made
for it. Once it has started, run `npm run seed` again: it moves the trip, its activities and its
proposals a week ahead, and opens the sample proposal "Sunset boat ride" again.

### Administrators

Administrators see the admin area at `/admin` (system health, user accounts: search, suspend,
restore) and don't take part in trips. Nobody can become one from the app. The seed creates
admin@travio.test; to promote another existing account:

```bash
cd server
npm run make-admin -- someone@example.com
```

A suspended account is logged out on its next request and can't log in until an admin restores it.

## Demo flow

1. Register a new account (or log in as the organizer).
2. Create a trip — you become its organizer.
3. On the trip page, create an invite link and copy it.
4. Open the link in a private window, create a second account, and join.
5. Both users now see the trip under **My trips**. *(Itinerary and expenses: see below.)*

## Project structure

```
client/src/
  api.js, auth.jsx, authContext.js   fetch helper, session state, RequireAuth
  pages/                             Login, Register, Home, CreateTrip, Trip, Join
server/
  prisma/schema.prisma               shared schema — change only in its own PR
  prisma/seed.js
  src/app.js                         Express app and route mounting
  src/middleware/                    requireAuth, requireTripMember, requireOrganizer
  src/routes/                        auth.js, trips.js, invitations.js
  src/lib/                           validation, session cookie
  src/live.js                        live updates (Socket.IO)
  test/                              npm test (node --test)
```

## Writing a trip-scoped route

```js
const router = require("express").Router({ mergeParams: true });
const requireAuth = require("../middleware/requireAuth");
const { requireTripMember, requireOrganizer } = require("../middleware/requireTripMember");

router.use(requireAuth, requireTripMember);   // req.user, req.tripId, req.membership
router.get("/", async (req, res) => { /* ... */ });
router.delete("/:id", requireOrganizer, async (req, res) => { /* organizer only */ });
```

Mount it in `src/app.js`, e.g. `app.use("/api/trips/:tripId/expenses", expenseRoutes)`.
Non-members get 404, non-organizers get 403. Money is always an `Int` in piastres.

A removed member's `Membership` is kept and marked with `removedAt`, so past expenses still add up.
`requireTripMember` already treats them as a non-member. If you query memberships yourself, add
`...ACTIVE` from `src/lib/members.js` to the `where` to skip them, and never delete a membership.

## API (accounts & trips)

| Method | Path | Who | Use case |
|---|---|---|---|
| POST | /api/auth/register | anyone | UC-01 |
| POST | /api/auth/login | anyone | UC-02 |
| POST | /api/auth/logout | anyone | UC-04 |
| GET | /api/auth/me | logged in | — |
| GET | /api/trips | logged in | UC-06 |
| POST | /api/trips | logged in | UC-08 |
| GET | /api/trips/:tripId | member | — |
| PUT | /api/trips/:tripId | organizer | UC-11 |
| POST | /api/trips/:tripId/invitations | organizer | UC-09 |
| GET | /api/invitations/:token | anyone | UC-10 |
| POST | /api/invitations/:token/accept | logged in | UC-10 |
| POST | /api/invitations/:token/decline | logged in | UC-10 |
| GET | /api/trips/:tripId/invitations | organizer | UC-09 (pending list) |
| DELETE | /api/trips/:tripId/invitations/:invitationId | organizer | UC-09 (cancel) |
| DELETE | /api/trips/:tripId/members/:membershipId | organizer | UC-12 |

### Itinerary and proposals (Jana)

| Method | Path | Who | Use case |
|---|---|---|---|
| GET | /api/trips/:tripId/itinerary | member | UC-13 |
| POST | /api/trips/:tripId/activities | organizer | UC-14 (409 on overlap; resend with `confirmOverlap: true`) |
| PUT | /api/activities/:id | organizer of its trip | UC-15 |
| DELETE | /api/activities/:id | organizer of its trip | UC-16 |
| GET | /api/trips/:tripId/proposals | member | UC-19 |
| POST | /api/trips/:tripId/proposals | member | UC-18 |
| POST | /api/proposals/:id/vote | member of its trip | UC-19 |
| POST | /api/proposals/:id/decide | organizer of its trip | UC-20 |
| GET | /api/trips/:tripId/documents | member | UC-21 |
| POST | /api/trips/:tripId/documents | member | UC-21 (multipart, one JPG, PNG or PDF up to 5 MB in the field `file`) |
| GET | /api/trips/:tripId/documents/:id/file | member | UC-21 (opens in the browser; `?download=1` saves it) |

Documents are stored in the shared database, not on a laptop's disk, so everyone can open them.
Never select `data` in a query that lists documents.

### Expenses, budgets and repayments (Rokaya)

All amounts are `Int` piastres (EGP 15.50 = 1550).

| Method | Path | Who | Use case |
|---|---|---|---|
| GET | /api/trips/:tripId/expenses | member | UC-24 (`?category=food`, `?membershipId=3` filter the list) |
| POST | /api/trips/:tripId/expenses | member | UC-22 (returns any budget alerts) |
| PUT | /api/trips/:tripId/expenses/:expenseId | recorder or organizer | UC-23 |
| DELETE | /api/trips/:tripId/expenses/:expenseId | recorder or organizer | UC-23 |
| PUT | /api/trips/:tripId/expenses/:expenseId/receipt | recorder or organizer | FR-44 (multipart, one JPG, PNG or PDF up to 5 MB in the field `receipt`; replaces the old one) |
| DELETE | /api/trips/:tripId/expenses/:expenseId/receipt | recorder or organizer | FR-44 |
| GET | /api/trips/:tripId/expenses/:expenseId/receipt | member | FR-44 (opens in the browser; `?download=1` saves it) |
| GET | /api/trips/:tripId/balances | member | UC-25 (balances, suggested repayments, budgets, and the requester's own personal budget) |
| PUT | /api/trips/:tripId/budgets | organizer | UC-26 |
| DELETE | /api/trips/:tripId/budgets/:budgetId | organizer | UC-26 |
| PUT | /api/trips/:tripId/personal-budget | member, for themselves | UC-27 (`{ limitAmount }`, or `null` to remove it) |
| POST | /api/trips/:tripId/repayments | member | UC-28 |

Receipts are stored in the database like documents, in the `Receipt` table, and deleted with their
expense. The form saves the expense first and then its receipt, so a refused receipt never stops
the expense from being saved: the form stays open with the reason, and Save changes tries again.
A personal budget is saved on the member's own `Membership` (`personalBudget`) and only ever sent
back to them.

### Live updates

The server runs Socket.IO on the same port as the API (`src/live.js`), with one room per trip that
only its active members can join. After saving a change, a route calls `tellTrip(tripId, event)`;
every member with the trip open then loads the new data through the API. Events:
`activity:added`, `activity:updated`, `activity:deleted`, `proposal:created`, `proposal:decided`,
`vote:cast`, `document:added` and `expense:changed` (an expense, receipt, repayment or budget
changed, FR-57). They carry only the trip's id, never trip data. Setting a personal budget sends
nothing, because nobody else sees it.
On the client, `src/lib/useTripLive.js` listens and reconnects after the connection drops.

### Administration

| Method | Path | Who | Use case |
|---|---|---|---|
| GET | /api/admin/health | admin | UC-31 |
| GET | /api/admin/users?q= | admin | UC-29 |
| POST | /api/admin/users/:id/suspend, /restore | admin | UC-29 |

## Git workflow

- Never commit to `main`; branch per feature (`fouad/…`, `jana/…`, `rokaya/…`) and open a PR.
- Reviews: Fouad → Jana, Jana → Rokaya, Rokaya → Fouad.
- `git pull origin main` at the start of every session.
- Schema changes go in their own small PR, announced in the group chat.

## What works / what's incomplete

| Use case | Status |
|---|---|
| UC-01 Register account | Working (no verification email yet) |
| UC-02 Log in | Working (2FA and lockout: not started; every session lasts 7 days) |
| UC-04 Log out | Working |
| UC-06 View my trips | Working |
| UC-08 Create trip | Working |
| UC-09 Invite members | Partial — link works; email delivery not started |
| UC-10 Respond to invitation | Working — accept or decline via link |
| UC-11 Edit trip details | Working |
| UC-12 Remove member | Working (the member's balance must be settled first) |
| UC-13 View itinerary | Working, with live updates (weather and travel times not started) |
| UC-14 Add activity | Working |
| UC-15 Edit or move activity | Working |
| UC-16 Delete activity | Working |
| UC-18 Create proposal | Working |
| UC-19 Vote on proposal | Working |
| UC-20 Decide on proposal | Working |
| UC-21 Manage trip documents | Working — upload, open and download (no delete yet) |
| UC-29 Manage user accounts | Working — search, suspend, restore (no "resend verification" until FR-02) |
| UC-31 Monitor system health | Partial — API and database checked; email, maps and weather not connected yet |
| UC-03, UC-05, UC-07, UC-17, UC-30 | Not started (Later; UC-30 waits for open question 3) |
