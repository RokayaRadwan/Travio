// Account roles (UC-29 to UC-31): who is an admin and who may suspend whom.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { isAdmin, statusChangeError } = require("../src/lib/roles");
const { requireAdmin, rejectAdmin } = require("../src/middleware/requireAdmin");

const admin = { id: 1, role: "admin" };
const otherAdmin = { id: 2, role: "admin" };
const user = { id: 3, role: "user" };

// A tiny stand-in for Express's res, recording the status and body.
function fakeRes() {
  return { code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
}

test("isAdmin only for role 'admin'", () => {
  assert.equal(isAdmin(admin), true);
  assert.equal(isAdmin(user), false);
  assert.equal(isAdmin(undefined), false);
});

test("an admin may suspend a user, but not themselves or another admin", () => {
  assert.equal(statusChangeError(admin, user), null);
  assert.match(statusChangeError(admin, admin), /your own account/);
  assert.match(statusChangeError(admin, otherAdmin), /can't be suspended/);
  assert.match(statusChangeError(user, { id: 4, role: "user" }), /Only administrators/);
});

test("requireAdmin lets admins through and answers 403 to everyone else", () => {
  let called = false;
  requireAdmin({ user: admin }, fakeRes(), () => { called = true; });
  assert.equal(called, true);

  const res = fakeRes();
  requireAdmin({ user }, res, () => assert.fail("should not continue"));
  assert.equal(res.code, 403);
});

test("rejectAdmin keeps admins out of trip actions", () => {
  const res = fakeRes();
  rejectAdmin({ user: admin }, res, () => assert.fail("should not continue"));
  assert.equal(res.code, 403);

  let called = false;
  rejectAdmin({ user }, fakeRes(), () => { called = true; });
  assert.equal(called, true);
});
