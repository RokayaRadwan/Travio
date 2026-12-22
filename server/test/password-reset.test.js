// Reset forgotten password (UC-03, FR-06). No database or mail server: an in-memory
// stand-in replaces src/db.js, and without SMTP_URL emails are collected in mail.sent.
process.env.NODE_ENV = "test";
delete process.env.SMTP_URL;
const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { getSecret, COOKIE_NAME } = require("../src/lib/session");

function fakeDb({ suspended = false } = {}) {
  const users = [{ id: 1, name: "Fouad", email: "fouad@travio.test", role: "user", suspendedAt: suspended ? new Date() : null,
    passwordChangedAt: null, passwordHash: bcrypt.hashSync("oldpassword", 4) }];
  const resets = [];
  let nextId = 1;
  const userOf = (r) => users.find((u) => u.id === r.userId);
  const db = {
    users,
    resets,
    user: {
      findUnique: async ({ where }) => users.find((u) => (where.id ? u.id === where.id : u.email === where.email)) ?? null,
      update: async ({ where, data }) => Object.assign(users.find((u) => u.id === where.id), data),
    },
    passwordReset: {
      deleteMany: async ({ where }) => {
        const keep = resets.filter((r) => !(r.userId === where.userId && r.usedAt === null));
        resets.splice(0, resets.length, ...keep);
      },
      create: async ({ data }) => { const row = { id: nextId++, usedAt: null, ...data }; resets.push(row); return row; },
      findUnique: async ({ where }) => {
        const row = resets.find((r) => r.tokenHash === where.tokenHash);
        return row ? { ...row, user: userOf(row) } : null;
      },
      updateMany: async ({ where, data }) => {
        const rows = resets.filter((r) => r.id === where.id && r.usedAt === null);
        rows.forEach((r) => Object.assign(r, data));
        return { count: rows.length };
      },
    },
  };
  // Prisma takes either a list of queries or a function.
  db.$transaction = (arg) => (Array.isArray(arg) ? Promise.all(arg) : arg(db));
  return db;
}

// Starts the real Express app on the stand-in database and sends one request.
async function send(db, method, path, body, cookie) {
  const dbPath = require.resolve("../src/db");
  const srcDir = require("node:path").dirname(dbPath);
  for (const file of Object.keys(require.cache)) if (file.startsWith(srcDir)) delete require.cache[file];
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };

  const server = require("../src/app").listen(0);
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(cookie && { cookie }) },
      body: body && JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, cookie: res.headers.get("set-cookie") };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
const mailbox = () => require("../src/lib/mail").sent; // reloaded with the app
const tokenIn = (email) => email.text.match(/\/reset-password\/([\w-]+)/)[1];

test("forgot password: same answer for any email, and a link only for a real account", async () => {
  const db = fakeDb();
  const unknown = await send(db, "POST", "/auth/forgot-password", { email: "nobody@travio.test" });
  assert.equal(unknown.status, 200);
  assert.equal(mailbox().length, 0);

  const known = await send(db, "POST", "/auth/forgot-password", { email: " Fouad@Travio.TEST " });
  assert.deepEqual(known.body, unknown.body);
  assert.equal(mailbox().length, 1);
  assert.equal(mailbox()[0].to, "fouad@travio.test");
  const token = tokenIn(mailbox()[0]);
  assert.equal(db.resets.length, 1);
  assert.notEqual(db.resets[0].tokenHash, token); // only the hash is stored
});

test("forgot password: a bad email is a field error; a suspended account gets no link", async () => {
  assert.equal((await send(fakeDb(), "POST", "/auth/forgot-password", { email: "nope" })).status, 400);
  const db = fakeDb({ suspended: true });
  assert.equal((await send(db, "POST", "/auth/forgot-password", { email: "fouad@travio.test" })).status, 200);
  assert.equal(mailbox().length, 0);
  assert.equal(db.resets.length, 0);
});

test("reset: sets the password, logs in, works once and ends older sessions", async () => {
  const db = fakeDb();
  const olderSession = `${COOKIE_NAME}=${jwt.sign({ sub: "1", iat: Math.floor(Date.now() / 1000) - 60 }, getSecret())}`;
  await send(db, "POST", "/auth/forgot-password", { email: "fouad@travio.test" });
  const token = tokenIn(mailbox()[0]);

  assert.deepEqual((await send(db, "GET", `/auth/reset-password/${token}`)).body, { email: "fouad@travio.test" });
  assert.equal((await send(db, "POST", `/auth/reset-password/${token}`, { password: "short" })).body.fields.password,
    "Password must be at least 8 characters");

  const res = await send(db, "POST", `/auth/reset-password/${token}`, { password: "brandnew123" });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, "fouad@travio.test");
  assert.ok(bcrypt.compareSync("brandnew123", db.users[0].passwordHash));
  assert.match(res.cookie, new RegExp(`^${COOKIE_NAME}=`));

  const again = await send(db, "POST", `/auth/reset-password/${token}`, { password: "another123" });
  assert.equal(again.status, 410);
  assert.equal(again.body.error, "This link has expired or was already used. Ask for a new one.");
  assert.equal((await send(db, "GET", "/auth/me", undefined, olderSession)).status, 401);
});

test("reset: expired, replaced and made-up links don't work", async () => {
  const db = fakeDb();
  await send(db, "POST", "/auth/forgot-password", { email: "fouad@travio.test" });
  const first = tokenIn(mailbox()[0]);
  await send(db, "POST", "/auth/forgot-password", { email: "fouad@travio.test" });
  const second = tokenIn(mailbox()[0]);
  assert.equal((await send(db, "GET", `/auth/reset-password/${first}`)).status, 410); // replaced
  assert.equal((await send(db, "GET", "/auth/reset-password/made-up")).status, 410);

  db.resets[0].expiresAt = new Date(Date.now() - 1000);
  assert.equal((await send(db, "POST", `/auth/reset-password/${second}`, { password: "brandnew123" })).status, 410);
  assert.ok(bcrypt.compareSync("oldpassword", db.users[0].passwordHash));
});
