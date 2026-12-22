// Jana — Itinerary & Collaboration
// Routes for viewing the itinerary and adding, editing and deleting activities.
// Covers UC-13 to UC-16 and FR-20, FR-21, FR-24 to FR-29.
// Login and trip membership use the shared requireAuth / requireTripMember middleware.

const express = require("express");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { requireTripMember } = require("../middleware/requireTripMember");
const { parseId } = require("../lib/validate");
const { isActive } = require("../lib/members");
const { tellTrip } = require("../live");
const { notifyTrip, dayName } = require("../lib/notify");

// ---------- helpers ----------

// "2026-11-14T00:00:00.000Z" -> "2026-11-14"
function toDayString(date) {
  return date.toISOString().slice(0, 10);
}

// Every day of the trip, from start date to end date inclusive (FR-20)
function tripDays(trip) {
  const days = [];
  const current = new Date(toDayString(trip.startDate) + "T00:00:00Z");
  const last = new Date(toDayString(trip.endDate) + "T00:00:00Z");
  while (current <= last) {
    days.push(toDayString(current));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return days;
}

// "09:30" -> 570 (minutes after midnight)
function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

// Two activities on the same day overlap if one starts before the other ends (FR-26)
function overlaps(a, b) {
  if (a.day !== b.day) return false;
  const aStart = toMinutes(a.startTime);
  const bStart = toMinutes(b.startTime);
  return aStart < bStart + b.durationMin && bStart < aStart + a.durationMin;
}

// "11:00" + 120 min -> "11:00–13:00"
function timeRange(activity) {
  const end = toMinutes(activity.startTime) + activity.durationMin;
  const hh = String(Math.floor(end / 60) % 24).padStart(2, "0");
  const mm = String(end % 60).padStart(2, "0");
  return `${activity.startTime}–${hh}:${mm}`;
}

// A value the form actually sent ("" means the field was left empty)
const given = (v) => v !== undefined && v !== null && v !== "";
const hasPin = (data) => given(data.lat) && given(data.lng);

// Checks the activity details. Returns { field: "message" } for every problem (FR-25)
function validateActivity(data, trip) {
  const errors = {};
  const name = (data.name || "").trim();
  if (!name) errors.name = "Name is required";
  else if (name.length > 100) errors.name = "Name must be 100 characters or fewer";

  const days = tripDays(trip);
  if (!data.day) errors.day = "Day is required";
  else if (!days.includes(data.day)) {
    errors.day = `Day must be within the trip dates (${days[0]} to ${days[days.length - 1]})`;
  }

  if (!data.startTime) errors.startTime = "Start time is required";
  else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(data.startTime)) {
    errors.startTime = "Start time must look like 09:30";
  }

  const duration = Number(data.durationMin);
  if (data.durationMin === undefined || data.durationMin === "") {
    errors.durationMin = "Duration is required";
  } else if (!Number.isInteger(duration) || duration < 5 || duration > 1440) {
    errors.durationMin = "Duration must be between 5 minutes and 24 hours";
  }

  if (data.place && data.place.length > 200) errors.place = "Place must be 200 characters or fewer";
  // A map pin comes with a place picked from the search (FR-24). Both or neither.
  if (given(data.lat) || given(data.lng)) {
    const lat = Number(data.lat);
    const lng = Number(data.lng);
    if (!hasPin(data) || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      errors.place = "That place's map location isn't valid. Pick it from the list again.";
    }
  }
  if (data.notes && data.notes.length > 1000) errors.notes = "Notes must be 1,000 characters or fewer";

  const links = (data.links || "").split("\n").map((l) => l.trim()).filter(Boolean);
  for (const link of links) {
    try {
      const url = new URL(link);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    } catch {
      errors.links = `"${link}" is not a valid link. Links must start with http:// or https://`;
      break;
    }
  }
  return errors;
}

// Turns the request body into the fields we store
function cleanActivity(data) {
  return {
    name: data.name.trim(),
    day: data.day,
    startTime: data.startTime,
    durationMin: Number(data.durationMin),
    place: data.place ? data.place.trim() : null,
    // No place, no pin
    lat: data.place?.trim() && hasPin(data) ? Number(data.lat) : null,
    lng: data.place?.trim() && hasPin(data) ? Number(data.lng) : null,
    notes: data.notes ? data.notes.trim() : null,
    links: data.links ? data.links.trim() : null,
  };
}

// What a participant gets if they add, edit or delete an activity through the API (FR-24, UC-14 E1)
const ORGANIZER_ONLY = "Only the organizer can add or change activities directly. Propose it instead.";

// Use after requireTripMember. Same check as requireOrganizer, but the message says what to do instead.
function requireActivityEditor(req, res, next) {
  if (req.membership.role !== "organizer") return res.status(403).json({ error: ORGANIZER_ONLY });
  next();
}

// For routes on one activity (no :tripId in the URL): loads the activity and
// checks that the logged-in user is the organizer of its trip. Non-members get
// 404, like a missing activity, so ids can't be probed (NFR-03).
async function requireActivityOrganizer(req, res, next) {
  const id = parseId(req.params.id);
  const activity = id ? await prisma.activity.findUnique({ where: { id }, include: { trip: true } }) : null;
  const membership = activity
    ? await prisma.membership.findUnique({ where: { tripId_userId: { tripId: activity.tripId, userId: req.user.id } } })
    : null;
  if (!activity || !isActive(membership)) return res.status(404).json({ error: "This activity no longer exists" });
  req.activity = activity;
  req.membership = membership;
  requireActivityEditor(req, res, next);
}

// ---------- routes ----------

const router = express.Router();

// UC-13 View itinerary: the trip, its days and all its activities in time order (FR-20, FR-21, FR-26)
router.get("/trips/:tripId/itinerary", requireAuth, requireTripMember, async (req, res) => {
  const trip = await prisma.trip.findUnique({ where: { id: req.tripId } });
  const activities = await prisma.activity.findMany({
    where: { tripId: trip.id },
    orderBy: [{ day: "asc" }, { startTime: "asc" }],
  });
  // Mark overlapping activities so every member sees the warning (FR-26)
  const withWarnings = activities.map((a) => ({
    ...a,
    overlapsWith: activities
      .filter((b) => b.id !== a.id && overlaps(a, b))
      .map((b) => `${b.name} (${timeRange(b)})`),
  }));
  res.json({ trip, days: tripDays(trip), activities: withWarnings });
});

// UC-14 Add activity (FR-24, FR-25, FR-26)
router.post("/trips/:tripId/activities", requireAuth, requireTripMember, requireActivityEditor, async (req, res) => {
  const trip = await prisma.trip.findUnique({ where: { id: req.tripId } });

  const errors = validateActivity(req.body, trip);
  if (Object.keys(errors).length > 0) return res.status(400).json({ errors });

  const data = cleanActivity(req.body);
  const sameDay = await prisma.activity.findMany({ where: { tripId: trip.id, day: data.day } });
  const clashes = sameDay.filter((b) => overlaps(data, b));
  if (clashes.length > 0 && !req.body.confirmOverlap) {
    // UC-14 A1: warn; the page can send the request again with confirmOverlap: true
    return res.status(409).json({
      overlap: true,
      message: "This overlaps with " + clashes.map((b) => `${b.name} (${timeRange(b)})`).join(", "),
    });
  }

  const activity = await prisma.activity.create({ data: { ...data, tripId: trip.id } });
  tellTrip(trip.id, "activity:added");
  await notifyTrip(trip.id, { except: [req.user.id], type: "activity_added",
    message: `${req.user.name} added ${activity.name} on ${dayName(activity.day)} to “${trip.name}”` });
  res.status(201).json(activity);
});

// UC-15 Edit or move activity (FR-27, FR-28)
router.put("/activities/:id", requireAuth, requireActivityOrganizer, async (req, res) => {
  const existing = req.activity;
  const errors = validateActivity(req.body, existing.trip);
  if (Object.keys(errors).length > 0) return res.status(400).json({ errors });

  const data = cleanActivity(req.body);
  const sameDay = await prisma.activity.findMany({
    where: { tripId: existing.tripId, day: data.day, NOT: { id: existing.id } },
  });
  const clashes = sameDay.filter((b) => overlaps(data, b));
  if (clashes.length > 0 && !req.body.confirmOverlap) {
    return res.status(409).json({
      overlap: true,
      message: "This overlaps with " + clashes.map((b) => `${b.name} (${timeRange(b)})`).join(", "),
    });
  }

  const activity = await prisma.activity.update({ where: { id: existing.id }, data });
  tellTrip(existing.tripId, "activity:updated");
  await notifyTrip(existing.tripId, { except: [req.user.id], type: "activity_changed",
    message: `${req.user.name} changed ${activity.name} (${dayName(activity.day)} ${activity.startTime}) in “${existing.trip.name}”` });
  res.json(activity);
});

// UC-16 Delete activity (FR-29)
router.delete("/activities/:id", requireAuth, requireActivityOrganizer, async (req, res) => {
  await prisma.activity.delete({ where: { id: req.activity.id } });
  tellTrip(req.activity.tripId, "activity:deleted");
  await notifyTrip(req.activity.tripId, { except: [req.user.id], type: "activity_deleted",
    message: `${req.user.name} removed ${req.activity.name} (${dayName(req.activity.day)}) from “${req.activity.trip.name}”` });
  res.status(204).end();
});

module.exports = router;

// Shared with routes/proposals.js (proposals use the same checks as activities)
module.exports.helpers = { validateActivity, cleanActivity, overlaps, timeRange, tripDays, requireActivityEditor };