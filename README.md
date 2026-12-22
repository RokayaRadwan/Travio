# Travio

Collaborative travel planner and budget manager (Software Engineering course project).
React + Vite client, Node.js + Express API, PostgreSQL on Supabase through Prisma 6.

## Setup (first time)

You need Node.js LTS and Git (`node -v`, `npm -v`, `git --version` should all print a version).

```bash
git clone https://github.com/RokayaRadwan/Travio.git
cd Travio/server
npm install
```

The server needs a `server/.env` file with the database connection:

- **Marking the submission:** use the `.env` file submitted with the code. Put it in the
  `server` folder, next to `package.json`. Nothing in it needs changing.
- **Team members:** run `cp .env.example .env` (Windows: `copy .env.example .env`), then fill in
  `DATABASE_URL` and `DIRECT_URL` from the Supabase dashboard: the project → **Connect** →
  **ORMs** → **Prisma**, with the database password in place of `[YOUR-PASSWORD]`. Use the
  **Session pooler** (port 5432) for both, and end `DATABASE_URL` with `?connection_limit=3`,
  as in `.env.example`. Never commit `.env`.

Then:

```bash
npx prisma migrate deploy     # applies any migrations the database doesn't have yet (none: does nothing)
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

**Emails (invitations, UC-09; forgot password, UC-03):** without `SMTP_URL` in `server/.env`,
each email is printed in the terminal running `npm run dev`: copy its link from there into
the browser. To really send it, set `SMTP_URL` (e.g. `smtps://you%40gmail.com:app-password@smtp.gmail.com:465`)
and optionally `MAIL_FROM`.

**Maps (FR-24):** the place search in the activity form and the map on each itinerary day use
OpenStreetMap (Nominatim for the search, its map tiles for the map). There's no API key, but the
browser and the API need internet, and Nominatim allows about one search a second for the whole
app, so the API queues searches and remembers answers for a day.

## The shared database: rules

All three of us use **one** Supabase database, so anything you do to it, everyone sees.

- **Never** run `npx prisma migrate reset`, `npx prisma db push` or `migrate dev` with
  `--force`. They can wipe everyone's data. If Prisma ever asks "Do you want to reset the
  database?", answer **no** and ask the other team members.
- **Changing the schema:** edit `schema.prisma` on your branch, then create the migration
  file without applying it: `npx prisma migrate dev --create-only --name <what-changed>`.
  Commit it in its own small PR. After the PR is merged, the person who merged it runs
  `npx prisma migrate deploy` once and tells the other team members.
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
proposals so the trip starts a week from that day, and opens the sample proposal "Sunset boat
ride" again. While the trip hasn't started, rerunning the seed changes nothing.

### Administrators

Administrators see the admin area at `/admin` (system health, user accounts: search, suspend,
restore) and don't take part in trips. Nobody can become one from the app. The seed creates
admin@travio.test; to promote another existing account:

```bash
cd server
npm run make-admin -- someone@example.com
```

A suspended account is logged out on its next request and can't log in until an admin restores it.

### Demo data (a full demo)

`npm run seed:demo` (in `server/`) adds a filled-in demo next to the test data above, dated
around the day you run it, so **run it the day before a demo**. It only adds its own six people
and four trips; running it again rebuilds just those (new dates, passwords back to `travio123`,
their notifications and reports reset) and leaves everything else in the database alone.

| Log in as | What they see |
|---|---|
| nour@travio.test | Organizer of **Alexandria by the sea**, which started yesterday: map pins on most days, two overlapping activities, two open proposals, an approved and a rejected one, 7 expenses (2 with receipts), budgets with Food past its alert, a repayment waiting for her to confirm, 2 documents, a pending email invitation to Laila. Also in **Dahab diving weekend** (in 6 weeks) and the past **Siwa Oasis escape** (all settled), with an emailed invitation to **Luxor and Aswan** on the Invitations page and 5 unread notifications |
| salma@travio.test | Participant in Alexandria with a personal budget at 85%; organizer of Dahab, where she reported Hany |
| omar@travio.test, karim@travio.test | Other Alexandria members (Karim's repayment is waiting; Omar's is confirmed) |
| laila@travio.test | Has Nour's invitation to Alexandria on her Invitations page |
| hany@travio.test | The member Salma reported |
| admin@travio.test | One open abuse report (Salma about Hany) and one already dismissed |

Every password is `travio123`. If the connection drops while it runs, run it again.

## Demo flow

Use two windows side by side: a normal one for the organizer and a private one for the
participant. Changes in one appear in the other without reloading.

**Accounts and trips**

1. Register a new account (or log in as the organizer).
2. Create a trip. You become its organizer.
3. On the trip page, select **Invite**. The dialog shows the invite link; copy it.
4. Open the link in a private window, create a second account, and select **Join trip**.
5. Both users now see the trip under **My trips**.

To skip steps 1 to 5, log in as `organizer@travio.test` and, in the private window,
`participant@travio.test`, and open "Alexandria weekend".

**Itinerary and proposals**

6. Organizer, **Itinerary** tab: add an activity. In **Place**, type part of a name (for example
   "Qaitbay") and pick a result: the day's map shows it as pin 1. Add a second one at an overlapping
   time to see the overlap warning, then select **Continue anyway**. Pins are numbered in time order
   and joined by a line; select one to see the activity.
7. Participant, **Decisions** tab: propose an activity for a later day of the trip. It appears on
   the organizer's screen.
8. Participant: vote Yes. Organizer: approve it. It joins the itinerary, marked
   "Proposed by" the participant.
9. **Documents** tab: upload a JPG, PNG or PDF (for example a ticket), then open it from the
   other window.

**Expenses and budgets**

10. Organizer, **Expenses** tab: **Set budgets**, for example Food EGP 2,000 with the alert at 80%.
11. Organizer: **Add expense**, Food, EGP 1,700, split equally, with a receipt photo. The message
    "Food has reached 85% of its budget" appears; the participant sees the expense, its
    **Receipt** link and the new balances.
12. Participant: **Set my budget**, for example EGP 500. Only the participant sees this card.
13. Participant, who owes the money: select **Other amount** on the suggested repayment and
    record part of it. It shows under **Waiting for confirmation**, and the balances don't change yet.
14. Organizer, who received it: select **Confirm**. The balances change and the repayment moves to
    **Recorded repayments**. (**Reject** instead removes it, if the money didn't arrive.)
    The participant records the rest the same way. Once confirmed, the payer or the organizer can
    **Delete** a repayment to correct a mistake.

**Administration**

15. Log in as `admin@travio.test`. The admin area opens with the system health.
16. **Users**: search for the participant, select **Suspend**, then **Suspend account**. The
    participant's window logs out on its next request. Select **Restore** to undo it.

**Notifications, settings and reports**

17. Participant: select the bell at the top. It lists what the others did, such as the approved
    proposal from step 8 and the expense from step 11. Select one to open it, or **Mark all as read**.
18. Select your initials at the top right to open **Settings**: change your name, your email (this
    asks for your password) or your password. Changing the password logs out your other windows.
19. Log out, select **Forgot password?** on the login screen and enter your email. Copy the reset
    link from the terminal running `npm run dev`, open it, and choose a new password.
20. Participant, **Members** tab: select the flag next to the organizer, choose a reason and send the
    report. As `admin@travio.test`, **Abuse reports** lists it: select **Dismiss** or **Suspend account**.
    The participant's bell then shows the decision.

## Project structure

```
client/src/
  App.jsx, main.jsx                  routes and start-up
  api.js, auth.jsx, authContext.js   fetch helper, session state, RequireAuth
  pages/                             Landing, Login, Register, ForgotPassword, ResetPassword, Home,
                                     Settings, CreateTrip, Trip, Join, NotFound
  pages/admin/                       admin area: system health, abuse reports, user accounts (UC-29–31)
  itinerary/                         Itinerary and Decisions tabs, activity form (Jana)
  components/                        shared UI (Dialog, Button, Card, Tabs, toasts, HomeSidebar,
                                     NotificationBell, DestinationField), the trip's
                                     dialogs (invite, edit trip), DocumentsPanel (Jana), and the
                                     Expenses tab: ExpensesPanel, AddExpenseDialog, BalancesCard,
                                     BudgetDialog, PersonalBudgetDialog (Rokaya)
  lib/                               money formatting, live updates (useTripLive), destination list
                                     and search, small hooks
  styles/tokens.css                  colours, type and spacing
server/
  index.js                           starts the API and live updates on port 3000
  prisma/schema.prisma               shared schema — change only in its own PR
  prisma/migrations/                 every database change, applied with migrate deploy
  prisma/seed.js                     test accounts and the sample trip
  scripts/make-admin.js              npm run make-admin -- someone@example.com
  src/app.js                         Express app and route mounting
  src/middleware/                    requireAuth, requireTripMember, requireOrganizer, requireAdmin
  src/routes/                        auth, account, trips, invitations, activities, proposals,
                                     documents, expenses, notifications, admin
  src/lib/                           validation, session cookie, money, members, roles, documents,
                                     mail (invitation and password reset emails), notify (the bell)
  src/live.js                        live updates (Socket.IO)
  test/                              npm test (node --test)
```

## Running the tests

```bash
cd server
npm test
```

This runs every `*.test.js` file in `server/test/` with Node's built-in test runner: unit tests
for money, validation, roles, documents, activities, the seed dates and the personal budget, and
integration tests for removing a member and for live updates. None of them use the database, so
they are safe to run any time. The last lines should say `# fail 0`.

To check the client code: `cd client` and `npm run lint`.

The manual system tests, TC-01 to TC-30, are in Chapter 7 of the project document.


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
| POST | /api/auth/login | anyone | UC-02 (429 while locked: FR-04) |
| POST | /api/auth/logout | anyone | UC-04 |
| POST | /api/auth/forgot-password | anyone | UC-03 (same answer whether or not the email has an account) |
| GET | /api/auth/reset-password/:token | anyone | UC-03 (410 once used or after 1 hour) |
| POST | /api/auth/reset-password/:token | anyone | UC-03 (sets the password and logs in) |
| GET | /api/auth/me | logged in | — |
| PUT | /api/account/profile | logged in | UC-05 (a new email needs `currentPassword`) |
| PUT | /api/account/password | logged in | UC-05 (ends the account's other sessions) |
| GET | /api/trips | logged in | UC-06 |
| POST | /api/trips | logged in | UC-08 |
| GET | /api/trips/:tripId | member | — |
| PUT | /api/trips/:tripId | organizer | UC-11 |
| POST | /api/trips/:tripId/invitations | organizer | UC-09 (with `email`, the link is emailed: FR-13) |
| GET | /api/invitations | logged in | UC-10 (open invitations emailed to you, for the Invitations page) |
| GET | /api/invitations/:token | anyone | UC-10 |
| POST | /api/invitations/:token/accept | logged in | UC-10 |
| POST | /api/invitations/:token/decline | logged in | UC-10 |
| GET | /api/trips/:tripId/invitations | organizer | UC-09 (pending list) |
| DELETE | /api/trips/:tripId/invitations/:invitationId | organizer | UC-09 (cancel) |
| DELETE | /api/trips/:tripId/members/:membershipId | organizer | UC-12 |
| POST | /api/trips/:tripId/reports | member | UC-30 (report another member: `membershipId`, `reason`, `details`) |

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
| GET | /api/places?q=citadel&near=Alexandria | logged in | FR-24 place search (OpenStreetMap; `near` is the trip's destination, whose places come first) |

Activities and proposals take optional `lat` and `lng` with `place`: send both (set when the place
was picked from the search) or neither. An activity without them has no pin on the map.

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
| GET | /api/trips/:tripId/balances | member | UC-25 (balances, suggested repayments, recorded repayments, budgets, and the requester's own personal budget) |
| PUT | /api/trips/:tripId/budgets | organizer | UC-26 |
| DELETE | /api/trips/:tripId/budgets/:budgetId | organizer | UC-26 |
| PUT | /api/trips/:tripId/personal-budget | member, for themselves | UC-27 (`{ limitAmount }`, or `null` to remove it) |
| POST | /api/trips/:tripId/repayments | the payer or organizer | UC-28 (`{ fromId, toId, amount }`; at most what is still owed, so part of a suggestion works too. Waits for confirmation unless the organizer or the receiver records it) |
| POST | /api/trips/:tripId/repayments/:repaymentId/confirm | its receiver or organizer | FR-50 (only confirmed repayments change the balances) |
| DELETE | /api/trips/:tripId/repayments/:repaymentId | its payer or organizer; also its receiver while it waits | FR-51 (withdraw, reject or delete) |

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

Notifications (UC-07) use a room per user instead: after saving one, `lib/notify.js` calls
`tellUser(userId, "notification:new")` and the bell (`components/NotificationBell.jsx`) reloads
its list. The bell also checks once a minute in case the connection was lost.

### Notifications (UC-07, FR-10)

| Method | Path | Who | Use case |
|---|---|---|---|
| GET | /api/notifications | logged in | UC-07 (the newest 30 and the unread count) |
| POST | /api/notifications/:id/read | logged in | UC-07 |
| POST | /api/notifications/read-all | logged in | UC-07 |

What creates one (never for the person who made the change): an invitation emailed to an
existing account; someone joining or declining your invitation; being removed from a trip; trip
details changed; an activity added, changed or removed; a proposal made or decided; an expense
you share added or changed; a budget reaching its alert level or going over (once, when it
happens); a repayment recorded to you or confirmed; an administrator's decision on your report.

### Administration

| Method | Path | Who | Use case |
|---|---|---|---|
| GET | /api/admin/health | admin | UC-31 |
| GET | /api/admin/users?q= | admin | UC-29 |
| POST | /api/admin/users/:id/suspend, /restore | admin | UC-29 |
| GET | /api/admin/reports?status=closed | admin | UC-30 (open reports by default, oldest first) |
| POST | /api/admin/reports/:id/resolve | admin | UC-30 (`action`: `suspend` or `dismiss`) |

## Git workflow

- Never commit to `main`; branch per feature (`fouad/…`, `jana/…`, `rokaya/…`) and open a PR.
- Reviews: Fouad → Jana, Jana → Rokaya, Rokaya → Fouad.
- `git pull origin main` at the start of every session.
- Schema changes go in their own small PR, announced to the other team members.

## What works / what's incomplete

| Use case | Status |
|---|---|
| UC-01 Register account | Working (no verification email yet) |
| UC-02 Log in | Working — 5 wrong passwords in a row lock login for 15 minutes (a password reset ends the lock); every session lasts 7 days; no two-factor login |
| UC-03 Reset forgotten password | Working — a link by email (printed in the server terminal unless `SMTP_URL` is set), single use, 1 hour; logs out every other session |
| UC-04 Log out | Working |
| UC-05 Manage profile and settings | Working — change name, email (with the current password) and password; a new password logs out every other session |
| UC-06 View my trips | Working |
| UC-07 View notifications | Working — the bell on My trips, Settings and trip pages; invitations, trip changes and budget alerts, live; mark one or all as read |
| UC-08 Create trip | Working — destination search suggests places as you type (a built-in list of 250 places; any other place can be typed) |
| UC-09 Invite members | Working — share a single-use link, or send one to an email address (FR-13) |
| UC-10 Respond to invitation | Working — accept or decline via the link, or from the Invitations page for invitations emailed to you |
| UC-11 Edit trip details | Working — shortening the dates lists the activities and open proposals on the removed days, and deletes them once confirmed |
| UC-12 Remove member | Working (the member's balance must be settled first) |
| UC-13 View itinerary | Working, with live updates and a map of each day's places (weather and travel times not started) |
| UC-14 Add activity | Working — the place can be picked from a search, which pins it on the day's map (FR-24) |
| UC-15 Edit or move activity | Working |
| UC-16 Delete activity | Working |
| UC-18 Create proposal | Working |
| UC-19 Vote on proposal | Working |
| UC-20 Decide on proposal | Working |
| UC-21 Manage trip documents | Working — upload, open and download (no delete yet) |
| UC-22 Add expense | Working — equal or custom split, a receipt (JPG, PNG or PDF up to 5 MB), budget alerts on screen |
| UC-23 Edit or delete expense | Working — the recorder or the organizer; locked once someone in it has been removed |
| UC-24 View expenses | Working — filters by category and person; live updates |
| UC-25 View budget and balances | Working — budget bars, balances, fewest-transfer repayments |
| UC-26 Set trip and category budgets | Working — organizer only; alert level 1–100% |
| UC-27 Set personal budget | Working — seen only by its owner |
| UC-28 Record repayment | Working — the payer records the full amount, or part of it with Other amount, and the receiver confirms or rejects it; once confirmed, the payer or the organizer can delete it (FR-51) |
| UC-29 Manage user accounts | Working — search, suspend, restore (no "resend verification" until FR-02) |
| UC-31 Monitor system health | Working — API, database (with its response time), the email service, which is checked by logging in to the SMTP server when `SMTP_URL` is set and otherwise shows as not set up, and maps and place search (OpenStreetMap's status page) |
| UC-30 Review abuse reports | Working — members report another member from the trip's Members tab (flag button); the admin suspends the account (closing every open report about them) or dismisses the report, and the reporter is notified. Reports are made in the app, not by email |
| UC-17 | Not started (Later) |

## Known issues

- There is no email verification after registering. Invitation and password reset emails are
  printed in the server terminal unless `SMTP_URL` is set.
- Asking for password reset links isn't rate limited.
- Trip documents can't be deleted yet.
- The map and place search need internet. If OpenStreetMap is down, the place can still be typed,
  but it gets no pin.
- Trip details and the member list don't update live; reload to see another member's change.
