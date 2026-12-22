// Notifications (UC-07, FR-10): which budget alerts are new, and the bell's routes.
const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { newlyAlerted, budgetAlertMessage } = require("../src/lib/notify");
const { budgetStatus } = require("../src/lib/money");
const { getSecret, COOKIE_NAME } = require("../src/lib/session");

// Food budget EGP 2,000 with an 80% alert, as in TC-24.
const food = (spent) => ({ id: 1, category: "food", limitAmount: 200000, alertPercent: 80, spent, ...budgetStatus(spent, 200000, 80) });

test("budget alerts: only a level this expense reached is new", () => {
  const dinner = { amount: 170000, category: "food" };
  assert.deepEqual(newlyAlerted([food(170000)], dinner, null).map((b) => b.percent), [85]); // 0% -> 85%
  assert.deepEqual(newlyAlerted([food(180000)], { amount: 10000, category: "food" }, null), []); // already at 85%
  assert.equal(newlyAlerted([food(210000)], { amount: 30000, category: "food" }, null)[0].level, "over"); // 90% -> 105%
  assert.deepEqual(newlyAlerted([food(170000)], { amount: 170000, category: "transport" }, null), []); // another category
  // An edit: the old EGP 1,000 is taken out before the new EGP 1,700 is counted.
  assert.equal(newlyAlerted([food(170000)], dinner, { amount: 100000, category: "food" }).length, 1);
  assert.deepEqual(newlyAlerted([food(170000)], dinner, { amount: 165000, category: "food" }), []); // was 82% already
});

test("budget alerts: the Expenses tab's wording", () => {
  assert.equal(budgetAlertMessage(food(170000)), "Food has reached 85% of its budget");
  assert.equal(budgetAlertMessage({ ...food(240000), category: null }), "Whole trip is over its budget (120%)");
});

// ---------- the routes ----------

function fakeDb() {
  const rows = [
    { id: 1, userId: 1, type: "expense_added", message: "Nour added Dinner", link: "/trips/3", readAt: null, createdAt: new Date("2026-12-22T10:00:00Z") },
    { id: 2, userId: 1, type: "invited", message: "Jana invited you", link: "/join/x", readAt: new Date(), createdAt: new Date("2026-12-22T09:00:00Z") },
    { id: 3, userId: 2, type: "budget_alert", message: "Someone else's", link: null, readAt: null, createdAt: new Date() },
  ];
  const mine = (where) => rows.filter((n) => n.userId === where.userId && (where.id === undefined || n.id === where.id) && (where.readAt !== null || n.readAt === null));
  return {
    rows,
    user: { findUnique: async ({ where }) => ({ id: where.id, name: "Test", email: "t@travio.test", role: "user", suspendedAt: null }) },
    notification: {
      findMany: async ({ where }) => mine(where),
      count: async ({ where }) => mine(where).length,
      updateMany: async ({ where, data }) => { const hit = mine(where); hit.forEach((n) => Object.assign(n, data)); return { count: hit.length }; },
    },
  };
}

async function send(db, method, path, userId = 1) {
  const dbPath = require.resolve("../src/db");
  const srcDir = require("node:path").dirname(dbPath);
  for (const file of Object.keys(require.cache)) if (file.startsWith(srcDir)) delete require.cache[file];
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };
  const server = require("../src/app").listen(0);
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api${path}`, {
      method, headers: { cookie: `${COOKIE_NAME}=${jwt.sign({ sub: String(userId) }, getSecret())}` },
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("GET notifications: only your own, with the unread count", async () => {
  const res = await send(fakeDb(), "GET", "/notifications");
  assert.equal(res.status, 200);
  assert.equal(res.body.unread, 1);
  assert.deepEqual(res.body.notifications.map((n) => [n.id, n.read]), [[1, false], [2, true]]);
});

test("mark read: one of yours, all of yours, never someone else's", async () => {
  const db = fakeDb();
  assert.equal((await send(db, "POST", "/notifications/3/read")).status, 404);
  assert.equal(db.rows[2].readAt, null);
  assert.equal((await send(db, "POST", "/notifications/1/read")).status, 204);
  assert.ok(db.rows[0].readAt);
  db.rows[0].readAt = null;
  assert.equal((await send(db, "POST", "/notifications/read-all")).status, 204);
  assert.ok(db.rows[0].readAt);
  assert.equal(db.rows[2].readAt, null);
});
