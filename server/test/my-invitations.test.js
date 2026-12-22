// The Invitations page: GET /api/invitations lists the open invitations emailed to you.
// No database: an in-memory stand-in replaces src/db.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { getSecret, COOKIE_NAME } = require("../src/lib/session");

const ME = { id: 7, name: "Salma", email: "salma@travio.test", role: "user", suspendedAt: null, passwordChangedAt: null };

function trip(id, name, { member = false, count = 2 } = {}) {
  return {
    id, name, destination: "Aswan, Egypt", startDate: new Date("2027-02-10"), endDate: new Date("2027-02-13"),
    _count: { memberships: count }, memberships: member ? [{ id: 99 }] : [],
  };
}

function fakeDb(rows) {
  const db = {
    queried: null,
    user: { findUnique: async ({ where }) => (where.id === ME.id ? ME : null) },
    invitation: { findMany: async (args) => { db.queried = args; return rows; } },
  };
  return db;
}

async function get(db) {
  const dbPath = require.resolve("../src/db");
  const srcDir = require("node:path").dirname(dbPath);
  for (const file of Object.keys(require.cache)) if (file.startsWith(srcDir)) delete require.cache[file];
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };
  const server = require("../src/app").listen(0);
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api/invitations`, {
      headers: { cookie: `${COOKIE_NAME}=${jwt.sign({ sub: String(ME.id) }, getSecret())}` },
    });
    return { status: res.status, body: await res.json() };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("GET /invitations: only open invitations to my email, newest first", async () => {
  const db = fakeDb([]);
  const res = await get(db);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { invitations: [] });
  const where = db.queried.where;
  assert.equal(where.email, ME.email);
  assert.equal(where.usedAt, null);
  assert.equal(where.declinedAt, null);
  assert.ok(where.expiresAt.gt instanceof Date);
  assert.deepEqual(db.queried.orderBy, { createdAt: "desc" });
});

test("GET /invitations: one per trip, and none for trips I'm already in", async () => {
  const invite = (id, t, token) => ({ id, tripId: t.id, token, createdAt: new Date(), expiresAt: new Date(Date.now() + 86400000), trip: t, sentBy: { name: "Mona" } });
  const db = fakeDb([
    invite(3, trip(1, "Aswan winter break", { count: 3 }), "newest"),
    invite(2, trip(1, "Aswan winter break", { count: 3 }), "older"),
    invite(1, trip(2, "Already there", { member: true }), "member"),
  ]);
  const res = await get(db);
  assert.equal(res.body.invitations.length, 1);
  const [inv] = res.body.invitations;
  assert.equal(inv.token, "newest");
  assert.equal(inv.invitedBy, "Mona");
  assert.deepEqual(Object.keys(inv.trip).sort(), ["destination", "endDate", "id", "memberCount", "name", "startDate"]);
  assert.equal(inv.trip.memberCount, 3);
});
