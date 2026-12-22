// Profile and settings (UC-05, FR-08), and ending old sessions after a password change.
// No database: a small in-memory stand-in replaces src/db.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { validateProfile, newPasswordError } = require("../src/lib/validate");
const { sessionOutdated, getSecret, COOKIE_NAME } = require("../src/lib/session");

test("profile: trims the name and lower-cases the email", () => {
  assert.deepEqual(validateProfile({ name: " Fouad ", email: " Fouad@Travio.TEST " }).data, { name: "Fouad", email: "fouad@travio.test" });
  assert.deepEqual(Object.keys(validateProfile({ name: "", email: "nope" }).errors), ["name", "email"]);
});

test("new password: at least 8 characters", () => {
  assert.equal(newPasswordError("short"), "Password must be at least 8 characters");
  assert.equal(newPasswordError(undefined), "Password must be at least 8 characters");
  assert.equal(newPasswordError("longenough"), null);
});

test("sessions started before the password changed are over", () => {
  const changedAt = new Date("2026-12-22T10:00:00.700Z");
  const at = (iso) => Math.floor(new Date(iso).getTime() / 1000);
  assert.equal(sessionOutdated({ passwordChangedAt: null }, at("2026-01-01T00:00:00Z")), false);
  assert.equal(sessionOutdated({ passwordChangedAt: changedAt }, at("2026-12-22T09:59:59Z")), true);
  assert.equal(sessionOutdated({ passwordChangedAt: changedAt }, at("2026-12-22T10:00:00.900Z")), false); // the new one
  assert.equal(sessionOutdated({ passwordChangedAt: changedAt }, undefined), true);
});

// ---------- the routes ----------

function fakeDb() {
  const users = [
    { id: 1, name: "Fouad", email: "fouad@travio.test", role: "user", suspendedAt: null, passwordChangedAt: null, passwordHash: bcrypt.hashSync("oldpassword", 4) },
    { id: 2, name: "Jana", email: "jana@travio.test", role: "user", suspendedAt: null, passwordChangedAt: null, passwordHash: bcrypt.hashSync("whatever1", 4) },
  ];
  const find = (where) => users.find((u) => (where.id ? u.id === where.id : u.email === where.email)) ?? null;
  return {
    users,
    user: {
      findUnique: async ({ where }) => find(where),
      update: async ({ where, data, select }) => {
        const user = Object.assign(find(where), data);
        return select ? Object.fromEntries(Object.keys(select).map((k) => [k, user[k]])) : user;
      },
    },
  };
}

const tokenFor = (userId, startedAt = Math.floor(Date.now() / 1000)) => jwt.sign({ sub: String(userId), iat: startedAt }, getSecret());

// Starts the real Express app on the stand-in database and sends one request.
async function send(db, method, path, body, token = tokenFor(1)) {
  const dbPath = require.resolve("../src/db");
  const srcDir = require("node:path").dirname(dbPath);
  for (const file of Object.keys(require.cache)) if (file.startsWith(srcDir)) delete require.cache[file];
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };

  const server = require("../src/app").listen(0);
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api${path}`, {
      method,
      headers: { cookie: `${COOKIE_NAME}=${token}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, cookie: res.headers.get("set-cookie") };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("PUT profile: a new name saves without the password", async () => {
  const db = fakeDb();
  const res = await send(db, "PUT", "/account/profile", { name: "Fouad Ahmed", email: "fouad@travio.test" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.user, { id: 1, name: "Fouad Ahmed", email: "fouad@travio.test", role: "user" });
});

test("PUT profile: a new email needs the current password, and must be free", async () => {
  const db = fakeDb();
  let res = await send(db, "PUT", "/account/profile", { name: "Fouad", email: "new@travio.test" });
  assert.equal(res.status, 400);
  assert.equal(res.body.fields.currentPassword, "Enter your current password to change your email");

  res = await send(db, "PUT", "/account/profile", { name: "Fouad", email: "jana@travio.test", currentPassword: "oldpassword" });
  assert.equal(res.status, 409);
  assert.equal(res.body.fields.email, "This email is already registered");

  res = await send(db, "PUT", "/account/profile", { name: "Fouad", email: "New@Travio.test", currentPassword: "oldpassword" });
  assert.equal(res.status, 200);
  assert.equal(db.users[0].email, "new@travio.test");
});

test("PUT password: checks the current one and the new one's length", async () => {
  const db = fakeDb();
  const res = await send(db, "PUT", "/account/password", { currentPassword: "wrong", newPassword: "short" });
  assert.equal(res.status, 400);
  assert.deepEqual(res.body.fields, { currentPassword: "Current password is incorrect", newPassword: "Password must be at least 8 characters" });
  assert.equal(db.users[0].passwordChangedAt, null);
});

test("PUT password: saves, keeps this session and ends the older ones", async () => {
  const db = fakeDb();
  const older = tokenFor(1, Math.floor(Date.now() / 1000) - 60);
  const res = await send(db, "PUT", "/account/password", { currentPassword: "oldpassword", newPassword: "newpassword" }, older);
  assert.equal(res.status, 200);
  assert.ok(bcrypt.compareSync("newpassword", db.users[0].passwordHash));
  assert.match(res.cookie, new RegExp(`^${COOKIE_NAME}=`)); // a fresh session for this browser

  const fresh = res.cookie.split(";")[0].split("=")[1];
  assert.equal((await send(db, "GET", "/auth/me", undefined, fresh)).status, 200);
  assert.equal((await send(db, "GET", "/auth/me", undefined, older)).status, 401);
});
