// The sample trip's dates (prisma/seed.js). No database needed.
const test = require("node:test");
const assert = require("node:assert/strict");
const { addDays, daysBetween, sampleStart, hasStarted } = require("../prisma/seed");

test("addDays crosses months and years", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(addDays("2027-03-01", -1), "2027-02-28");
});

test("daysBetween counts whole days", () => {
  assert.equal(daysBetween("2026-12-18", "2026-12-28"), 10);
  assert.equal(daysBetween("2026-12-28", "2026-12-18"), -10);
});

test("the sample trip starts a week from today", () => {
  assert.equal(sampleStart(new Date("2026-12-21T22:30:00Z")), "2026-12-28");
});

test("the sample trip is moved once it has started, not before", () => {
  const today = new Date("2026-12-21T12:00:00Z");
  assert.equal(hasStarted({ startDate: new Date("2026-12-18") }, today), true);
  assert.equal(hasStarted({ startDate: new Date("2026-12-21") }, today), true);
  assert.equal(hasStarted({ startDate: new Date("2026-12-22") }, today), false);
});
