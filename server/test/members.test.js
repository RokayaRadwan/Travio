// Removing a member (UC-12, FR-17, FR-59). No database: the route test at the
// end swaps src/db.js for a small in-memory stand-in.
const test = require("node:test");
const assert = require("node:assert/strict");
const { removalError, involvesRemoved, balanceOf } = require("../src/lib/members");
const { computeBalances, suggestRepayments } = require("../src/lib/money");

const TRIP = 1;
const member = (over = {}) => ({ id: 3, tripId: TRIP, userId: 30, role: "participant", removedAt: null, ...over });
const shares = (...ids) => ids.map((membershipId) => ({ membershipId, amount: 10000 }));

// Member 1 (organizer) paid EGP 300.00 for members 1, 2 and 3.
const dinner = { tripId: TRIP, paidById: 1, recordedById: 1, amount: 30000, shares: shares(1, 2, 3) };
const paidBack = { tripId: TRIP, fromId: 3, toId: 1, amount: 10000 };

test("removal: a settled participant can be removed", () => {
  assert.equal(removalError(member(), TRIP, 0), null);
});

test("removal: refused while the member owes or is owed money (FR-59)", () => {
  for (const balance of [-10000, 1, 10000]) {
    assert.deepEqual(removalError(member(), TRIP, balance), {
      status: 409, error: "Settle this member's balance before removing them",
    });
  }
});

test("removal: not the organizer, another trip's member, or someone already removed", () => {
  assert.equal(removalError(member({ role: "organizer" }), TRIP, 0).status, 400);
  assert.equal(removalError(member({ tripId: 2 }), TRIP, 0).status, 404);
  assert.equal(removalError(member({ removedAt: new Date() }), TRIP, 0).status, 404);
  assert.equal(removalError(null, TRIP, 0).status, 404);
});

test("an expense is locked once its payer or someone sharing it was removed", () => {
  assert.equal(involvesRemoved(dinner, new Set()), false);
  assert.equal(involvesRemoved(dinner, new Set([3])), true);
  assert.equal(involvesRemoved(dinner, new Set([1])), true);
  assert.equal(involvesRemoved({ ...dinner, shares: shares(1, 2) }, new Set([3])), false);
});

test("deleting a settled member's records would break the balances; keeping them doesn't", () => {
  // What onDelete: Cascade used to leave behind: no share and no repayment for member 3.
  const afterDelete = computeBalances([1, 2], [{ ...dinner, shares: shares(1, 2) }], []);
  assert.throws(() => suggestRepayments(afterDelete), /do not add up to zero/);

  const afterMark = computeBalances([1, 2, 3], [dinner], [paidBack]);
  assert.deepEqual(suggestRepayments(afterMark), [{ fromId: 2, toId: 1, amount: 10000 }]);
});

// ---------- the route itself ----------

function fakeDb({ repayments }) {
  const memberships = [
    member({ id: 1, userId: 10, role: "organizer" }),
    member({ id: 2, userId: 20 }),
    member({ id: 3, userId: 30 }),
  ];
  const calls = { deletedVotes: [], deletedRepayments: [] };
  const db = {
    calls,
    memberships,
    user: { findUnique: async ({ where }) => ({ id: where.id, name: "Test", email: "t@travio.test", role: "user", suspendedAt: null }) },
    membership: {
      findUnique: async ({ where }) =>
        memberships.find((m) => (where.id ? m.id === where.id : m.tripId === where.tripId_userId.tripId && m.userId === where.tripId_userId.userId)) ?? null,
      findMany: async () => memberships,
      update: async ({ where, data }) => Object.assign(memberships.find((m) => m.id === where.id), data),
      delete: async () => { throw new Error("a member must be marked as removed, never deleted (FR-59)"); },
    },
    expense: { findMany: async () => [dinner] },
    repayment: {
      findMany: async () => repayments,
      deleteMany: async ({ where }) => { calls.deletedRepayments.push(where); },
    },
    vote: { deleteMany: async ({ where }) => { calls.deletedVotes.push(where); } },
  };
  db.$transaction = (run) => run(db);
  return db;
}

// Starts the real Express app on the stand-in database and sends one request.
async function removeMember(db, membershipId, asUserId = 10) {
  const dbPath = require.resolve("../src/db");
  const srcDir = require("node:path").dirname(dbPath);
  for (const file of Object.keys(require.cache)) if (file.startsWith(srcDir)) delete require.cache[file];
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };

  const jwt = require("jsonwebtoken");
  const { getSecret, COOKIE_NAME } = require("../src/lib/session");
  const token = jwt.sign({ sub: String(asUserId) }, getSecret());
  const server = require("../src/app").listen(0);
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api/trips/${TRIP}/members/${membershipId}`, {
      method: "DELETE", headers: { cookie: `${COOKIE_NAME}=${token}` },
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("DELETE member: refused while unsettled, and nothing changes (TC-10)", async () => {
  const db = fakeDb({ repayments: [] });
  const res = await removeMember(db, 3);
  assert.equal(res.status, 409);
  assert.equal(res.body.error, "Settle this member's balance before removing them");
  assert.equal(db.memberships[2].removedAt, null);
  assert.equal(db.calls.deletedVotes.length, 0);
});

test("DELETE member: a settled member is marked as removed, not deleted (TC-09)", async () => {
  const db = fakeDb({ repayments: [paidBack] });
  const res = await removeMember(db, 3);
  assert.equal(res.status, 204);
  assert.ok(db.memberships[2].removedAt instanceof Date);
  // their repayments still waiting for confirmation are dropped; confirmed ones stay
  assert.deepEqual(db.calls.deletedRepayments, [{ tripId: TRIP, confirmedAt: null, OR: [{ fromId: 3 }, { toId: 3 }] }]);
  assert.equal(await balanceOf(db, TRIP, 1), 10000); // still owed by member 2 only
  assert.equal(await balanceOf(db, TRIP, 2), -10000);
  assert.equal((await removeMember(db, 3)).status, 404); // already gone
  assert.equal((await removeMember(db, 2, 30)).status, 404); // and no longer a member themselves
});

test("DELETE member: participants can't remove anyone", async () => {
  const res = await removeMember(fakeDb({ repayments: [paidBack] }), 3, 20);
  assert.equal(res.status, 403);
});
