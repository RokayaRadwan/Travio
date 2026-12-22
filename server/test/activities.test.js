// Jana's itinerary helpers (routes/activities.js): overlaps, times, days, validation.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { overlaps, timeRange, tripDays, validateActivity, requireActivityEditor } = require("../src/routes/activities").helpers;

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

test("only the organizer changes activities; participants are told to propose instead", () => {
  let called = false;
  requireActivityEditor({ membership: { role: "organizer" } }, {}, () => { called = true; });
  assert.equal(called, true);

  const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  requireActivityEditor({ membership: { role: "participant" } }, res, () => assert.fail("should not continue"));
  assert.equal(res.code, 403);
  assert.equal(res.body.error, "Only the organizer can add or change activities directly. Propose it instead.");
});

test("map pin: both coordinates or none, in range, and only with a place (FR-24)", () => {
  const { cleanActivity } = require("../src/routes/activities").helpers;
  const base = { name: "Citadel", day: "2026-12-19", startTime: "14:00", durationMin: 90, place: "Citadel of Qaitbay" };
  assert.deepEqual(validateActivity({ ...base, lat: 31.21, lng: 29.88 }, trip), {});
  assert.deepEqual(validateActivity({ ...base, lat: "", lng: "" }, trip), {});
  assert.ok(validateActivity({ ...base, lat: 31.21 }, trip).place);
  assert.ok(validateActivity({ ...base, lat: 95, lng: 29.88 }, trip).place);
  assert.ok(validateActivity({ ...base, lat: "north", lng: 29.88 }, trip).place);

  assert.deepEqual([cleanActivity({ ...base, lat: "31.21", lng: "29.88" })].map(({ lat, lng }) => [lat, lng]), [[31.21, 29.88]]);
  const noPlace = cleanActivity({ ...base, place: "  ", lat: 31.21, lng: 29.88 });
  assert.equal(noPlace.lat, null);
  assert.equal(noPlace.lng, null);
});
