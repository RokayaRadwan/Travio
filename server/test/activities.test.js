// Jana's itinerary helpers (routes/activities.js): overlaps, times, days, validation.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { overlaps, timeRange, tripDays, validateActivity } = require("../src/routes/activities").helpers;

const trip = { startDate: new Date("2026-12-18T00:00:00Z"), endDate: new Date("2026-12-20T00:00:00Z") };
const act = (startTime, durationMin, day = "2026-12-18") => ({ day, startTime, durationMin });

test("trip days run from start to end, inclusive", () => {
  assert.deepEqual(tripDays(trip), ["2026-12-18", "2026-12-19", "2026-12-20"]);
});

test("overlap: one starts before the other ends, same day only", () => {
  assert.equal(overlaps(act("14:00", 120), act("14:30", 90)), true);
  assert.equal(overlaps(act("09:00", 60), act("10:00", 30)), false); // back to back is fine
  assert.equal(overlaps(act("14:00", 120), act("14:30", 90, "2026-12-19")), false);
});

test("time range shows the computed end", () => {
  assert.equal(timeRange(act("11:00", 120)), "11:00–13:00");
  assert.equal(timeRange(act("23:30", 60)), "23:30–00:30");
});

test("validation: a field error for each problem", () => {
  const errors = validateActivity({ name: "", day: "2027-01-01", startTime: "9", durationMin: 2, links: "tickets" }, trip);
  assert.deepEqual(Object.keys(errors).sort(), ["day", "durationMin", "links", "name", "startTime"]);
  assert.deepEqual(validateActivity({ name: "Citadel", day: "2026-12-19", startTime: "14:00", durationMin: 90 }, trip), {});
});
