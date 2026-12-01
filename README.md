# Travio

Collaborative travel planner and budget manager (Software Engineering course project).
React + Vite client, Node.js + Express API, SQLite through Prisma 6.

## Setup (first time)

You need Node.js LTS and Git (`node -v`, `npm -v`, `git --version` should all print a version).

```bash
git clone https://github.com/RokayaRadwan/Travio.git
cd Travio/server
npm install
cp .env.example .env          # Windows: copy .env.example .env
npx prisma migrate dev        # creates server/dev.db
npm run seed                  # test users + a test trip (safe to rerun)
npm run dev                   # API on http://localhost:3000
```

In a second terminal:

```bash
cd Travio/client
npm install
npm run dev                   # open http://localhost:5173
```

After pulling changes that touch `server/prisma/`, run `npx prisma migrate dev` again.

## Test logins

| Email | Password | Role in "Alexandria weekend" |
|---|---|---|
| organizer@travio.test | travio123 | Organizer |
| participant@travio.test | travio123 | Participant |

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
| POST | /api/trips/:tripId/invitations | organizer | UC-09 |
| GET | /api/invitations/:token | anyone | UC-10 |
| POST | /api/invitations/:token/accept | logged in | UC-10 |
| DELETE | /api/trips/:tripId/members/:membershipId | organizer | UC-12 |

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
| UC-10 Respond to invitation | Partial — accept via link works; decline not started |
| UC-12 Remove member | Working |
| UC-03, UC-05, UC-07, UC-11 | Not started (Later) |
