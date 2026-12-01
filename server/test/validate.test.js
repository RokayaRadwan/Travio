const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateRegistration, validateTrip, invitationStatus, parseDate } = require("../src/lib/validate");

test("registration: trims name and lower-cases email", () => {
  const { data } = validateRegistration({ name: "  Fouad ", email: " Fouad@Example.COM ", password: "longenough" });
  assert.deepEqual(data, { name: "Fouad", email: "fouad@example.com", password: "longenough" });
});

test("registration: rejects bad email and short password", () => {
  const { errors } = validateRegistration({ name: "A", email: "nope", password: "short" });
  assert.ok(errors.email);
  assert.ok(errors.password);
});

test("trip: end date before start date is rejected", () => {
  const { errors } = validateTrip({ name: "X", destination: "Y", startDate: "2026-12-10", endDate: "2026-12-09" });
  assert.match(errors.endDate, /on or after/);
});

test("trip: same-day trip is allowed", () => {
  const { data } = validateTrip({ name: "X", destination: "Y", startDate: "2026-12-10", endDate: "2026-12-10" });
  assert.ok(data);
});

test("trip: malformed dates give 400-style errors, not a crash", () => {
  const { errors } = validateTrip({ name: "X", destination: "Y", startDate: "garbage", endDate: 42 });
  assert.ok(errors.startDate);
  assert.ok(errors.endDate);
  assert.equal(parseDate("garbage"), null);
});

test("invitation status: valid, used, expired", () => {
  const now = new Date("2026-12-01T10:00:00Z");
  const future = new Date("2026-12-05T10:00:00Z");
  const past = new Date("2026-11-30T10:00:00Z");
  assert.equal(invitationStatus({ usedAt: null, expiresAt: future }, now), "valid");
  assert.equal(invitationStatus({ usedAt: past, expiresAt: future }, now), "used");
  assert.equal(invitationStatus({ usedAt: null, expiresAt: past }, now), "expired");
});
