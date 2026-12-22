// Abuse reports (UC-30, FR-19): members report another member; an administrator reviews.
// No database: an in-memory stand-in replaces src/db.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { validateReport } = require("../src/lib/validate");
const { getSecret, COOKIE_NAME } = require("../src/lib/session");

const TRIP = 1;
const ADMIN = 99;

test("report: a reason from the list; Other needs details", () => {
  assert.deepEqual(validateReport({ reason: "spam" }).data, { reason: "spam", details: null });
  assert.equal(validateReport({ reason: "rude" }).errors.reason, "Choose a reason");
  assert.equal(validateReport({ reason: "other", details: "  " }).errors.details, "Say what happened");
  assert.equal(validateReport({ reason: "harassment", details: "x".repeat(1001) }).errors.details, "Keep it under 1000 characters");
});

function fakeDb() {
  const users = [
    { id: 10, name: "Nour", email: "nour@travio.test", role: "user", suspendedAt: null },
    { id: 20, name: "Sami", email: "sami@travio.test", role: "user", suspendedAt: null },
    { id: 30, name: "Omar", email: "omar@travio.test", role: "user", suspendedAt: null },
    { id: ADMIN, name: "Admin", email: "admin@travio.test", role: "admin", suspendedAt: null },
  ];
  const memberships = [
    { id: 1, tripId: TRIP, userId: 10, role: "organizer", removedAt: null },
    { id: 2, tripId: TRIP, userId: 20, role: "participant", removedAt: null },
    { id: 3, tripId: 2, userId: 30, role: "organizer", removedAt: null },
  ];
  const reports = [];
  const user = (id) => users.find((u) => u.id === id);
  const matches = (r, where) => Object.entries(where).every(([k, v]) =>
    k === "id" && v?.in ? v.in.includes(r.id) : k === "status" && v?.not ? r.status !== v.not : r[k] === v);
  const db = {
    users, reports,
    user: {
      findUnique: async ({ where }) => user(where.id) ?? null,
      update: async ({ where, data }) => Object.assign(user(where.id), data),
    },
    membership: {
      findUnique: async ({ where }) => memberships.find((m) => (where.id
        ? m.id === where.id
        : m.tripId === where.tripId_userId.tripId && m.userId === where.tripId_userId.userId)) ?? null,
    },
    report: {
      findFirst: async ({ where }) => reports.find((r) => matches(r, where)) ?? null,
      findMany: async ({ where }) => reports.filter((r) => matches(r, where)),
      findUnique: async ({ where }) => { const r = reports.find((x) => x.id === where.id); return r ? { ...r, reportedUser: user(r.reportedUserId) } : null; },
      create: async ({ data }) => { const r = { id: reports.length + 1, status: "open", createdAt: new Date(), ...data }; reports.push(r); return r; },
      updateMany: async ({ where, data }) => { const hit = reports.filter((r) => matches(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; },
    },
  };
  db.$transaction = (list) => Promise.all(list);
  return db;
}

async function send(db, method, path, body, userId) {
  const dbPath = require.resolve("../src/db");
  const srcDir = require("node:path").dirname(dbPath);
  for (const file of Object.keys(require.cache)) if (file.startsWith(srcDir)) delete require.cache[file];
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };
  const server = require("../src/app").listen(0);
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api${path}`, {
      method,
      headers: { cookie: `${COOKIE_NAME}=${jwt.sign({ sub: String(userId) }, getSecret())}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("POST report: a member reports another member of the same trip, once", async () => {
  const db = fakeDb();
  const res = await send(db, "POST", `/trips/${TRIP}/reports`, { membershipId: 1, reason: "harassment", details: "Rude messages" }, 20);
  assert.equal(res.status, 201);
  assert.deepEqual([db.reports[0].reporterId, db.reports[0].reportedUserId, db.reports[0].tripId], [20, 10, TRIP]);

  const again = await send(db, "POST", `/trips/${TRIP}/reports`, { membershipId: 1, reason: "spam" }, 20);
  assert.equal(again.status, 409);
  assert.equal(again.body.error, "You've already reported them. An administrator will review it.");
});

test("POST report: not yourself, not someone from another trip, and only members", async () => {
  const db = fakeDb();
  assert.equal((await send(db, "POST", `/trips/${TRIP}/reports`, { membershipId: 2, reason: "spam" }, 20)).status, 400);
  assert.equal((await send(db, "POST", `/trips/${TRIP}/reports`, { membershipId: 3, reason: "spam" }, 20)).status, 404);
  assert.equal((await send(db, "POST", `/trips/${TRIP}/reports`, { membershipId: 1, reason: "spam" }, 30)).status, 404);
  assert.equal(db.reports.length, 0);
});

test("resolve: suspending closes every open report about that account; only admins", async () => {
  const db = fakeDb();
  await send(db, "POST", `/trips/${TRIP}/reports`, { membershipId: 1, reason: "harassment" }, 20);
  db.reports.push({ id: 2, reporterId: 30, reportedUserId: 10, tripId: null, reason: "spam", status: "open", createdAt: new Date() });

  assert.equal((await send(db, "POST", "/admin/reports/1/resolve", { action: "suspend" }, 20)).status, 403); // not an admin
  const res = await send(db, "POST", "/admin/reports/1/resolve", { action: "suspend" }, ADMIN);
  assert.equal(res.status, 200);
  assert.equal(res.body.closed, 2);
  assert.ok(db.users[0].suspendedAt);
  assert.deepEqual(db.reports.map((r) => r.status), ["actioned", "actioned"]);
  assert.equal((await send(db, "POST", "/admin/reports/1/resolve", { action: "dismiss" }, ADMIN)).status, 409);
});

test("resolve: dismissing closes only that report and suspends nobody", async () => {
  const db = fakeDb();
  await send(db, "POST", `/trips/${TRIP}/reports`, { membershipId: 1, reason: "spam" }, 20);
  const res = await send(db, "POST", "/admin/reports/1/resolve", { action: "dismiss" }, ADMIN);
  assert.equal(res.status, 200);
  assert.equal(db.reports[0].status, "dismissed");
  assert.equal(db.reports[0].resolvedById, ADMIN);
  assert.equal(db.users[0].suspendedAt, null);
});
