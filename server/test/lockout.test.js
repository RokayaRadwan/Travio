// Login lockout (UC-02, FR-04): 5 wrong passwords in a row lock login for 15 minutes.
// No database: an in-memory stand-in replaces src/db.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");

function fakeDb() {
  const user = { id: 1, name: "Fouad", email: "fouad@travio.test", role: "user", suspendedAt: null, passwordChangedAt: null,
    failedLogins: 0, lockedUntil: null, passwordHash: bcrypt.hashSync("rightpassword", 4) };
  return {
    user: {
      row: user,
      findUnique: async ({ where }) => (where.email === user.email || where.id === user.id ? { ...user } : null),
      update: async ({ data, select }) => {
        for (const [key, value] of Object.entries(data)) user[key] = value?.increment ? user[key] + value.increment : value;
        return select ? { failedLogins: user.failedLogins } : { ...user };
      },
    },
  };
}

async function login(db, password, email = "fouad@travio.test") {
  const dbPath = require.resolve("../src/db");
  const srcDir = require("node:path").dirname(dbPath);
  for (const file of Object.keys(require.cache)) if (file.startsWith(srcDir)) delete require.cache[file];
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };
  const server = require("../src/app").listen(0);
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
    });
    return { status: res.status, body: await res.json() };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("lockout: the 5th wrong password in a row locks login for 15 minutes", async () => {
  const db = fakeDb();
  for (let i = 1; i <= 4; i++) {
    const res = await login(db, "wrong");
    assert.equal(res.status, 401);
    assert.equal(res.body.error, "Email or password is incorrect");
  }
  const fifth = await login(db, "wrong");
  assert.equal(fifth.status, 429);
  assert.equal(fifth.body.error, "Too many failed attempts. Try again in 15 minutes, or reset your password.");
  const minutes = (db.user.row.lockedUntil - Date.now()) / 60000;
  assert.ok(minutes > 14.9 && minutes <= 15);

  // Even the right password is refused while locked.
  assert.equal((await login(db, "rightpassword")).status, 429);
});

test("lockout: ends after 15 minutes, and a right password resets the count", async () => {
  const db = fakeDb();
  db.user.row.lockedUntil = new Date(Date.now() - 1000);
  for (let i = 0; i < 3; i++) await login(db, "wrong");
  assert.equal(db.user.row.failedLogins, 3);
  assert.equal((await login(db, "rightpassword")).status, 200);
  assert.equal(db.user.row.failedLogins, 0);
  assert.equal(db.user.row.lockedUntil, null);
});

test("lockout: an unknown email is never locked and gives the usual message", async () => {
  const db = fakeDb();
  for (let i = 0; i < 6; i++) {
    const res = await login(db, "wrong", "nobody@travio.test");
    assert.equal(res.status, 401);
  }
});
