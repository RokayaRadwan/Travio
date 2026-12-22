// Jana — Proposals and voting
// Routes for proposing activities, voting and deciding. Covers UC-18 to UC-20 and FR-32 to FR-38.
// Login and trip membership use the shared requireAuth / requireTripMember middleware;
// a vote belongs to the voter's trip Membership.

const express = require("express");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { requireTripMember } = require("../middleware/requireTripMember");
const { parseId } = require("../lib/validate");
const { ACTIVE, isActive } = require("../lib/members");
const { tellTrip } = require("../live");
const { notifyTrip, dayName } = require("../lib/notify");
const { validateActivity, cleanActivity, overlaps, timeRange, tripDays } =
  require("./activities").helpers;

const STATUS_LABELS = {
  approved_by_organizer: "Approved by organizer",
  rejected_by_organizer: "Rejected by organizer",
  approved_by_vote: "Approved by vote",
  rejected_by_vote: "Rejected by vote",
};

// Today's date on this computer, e.g. "2026-12-01"
function todayLocal() {
  return new Date().toLocaleDateString("en-CA");
}

const router = express.Router();


// Decides an open proposal and, if it's approved, adds its activity to the itinerary (FR-38).
// Returns the message to show the organizer, or null if it was already decided.
// Several members can open the trip at the same moment, so only the request that
// changes the status from "open" goes on; the others would add the activity again.
async function settle(proposal, trip, status) {
  const approved = status.startsWith("approved");
  // FR-38 invalid case: the trip dates changed, so the activity cannot be added
  const fits = tripDays(trip).includes(proposal.day);

  // Save the decision and the new activity together, so one never exists without the other
  const decided = await prisma.$transaction(async (tx) => {
    const claimed = await tx.proposal.updateMany({
      where: { id: proposal.id, status: "open" },
      data: { status, decidedAt: new Date() },
    });
    if (claimed.count !== 1) return false;
    if (approved && fits) {
      const activity = await tx.activity.create({
        data: {
          tripId: proposal.tripId,
          name: proposal.name,
          day: proposal.day,
          startTime: proposal.startTime,
          durationMin: proposal.durationMin,
          place: proposal.place,
          lat: proposal.lat,
          lng: proposal.lng,
          notes: proposal.notes,
          links: proposal.links,
          proposedBy: proposal.proposedBy,
        },
      });
      await tx.proposal.update({ where: { id: proposal.id }, data: { activityId: activity.id } });
    }
    return true;
  });
  if (!decided) return null;

  tellTrip(proposal.tripId, "proposal:decided");
  if (approved && fits) tellTrip(proposal.tripId, "activity:added");
  const how = status.endsWith("by_vote") ? "by vote" : "by the organizer";
  await notifyTrip(proposal.tripId, {
    type: "proposal_decided",
    message: !approved
      ? `${proposal.name} was rejected ${how} in “${trip.name}”`
      : fits ? `${proposal.name} was approved ${how} and added to the itinerary of “${trip.name}”`
        : `${proposal.name} was approved ${how}, but its day is outside the dates of “${trip.name}”`,
  });
  if (!approved) return "Proposal rejected";
  return fits
    ? "Proposal approved and added to the itinerary"
    : "Approved activity could not be added: its day is outside the trip dates";
}

// FR-37: proposals past their deadline without an organizer decision are decided by the votes.
// Checked every time proposals are loaded or voted on.
async function settleExpired(trip) {
  const expired = await prisma.proposal.findMany({
    where: { tripId: trip.id, status: "open", deadline: { lte: new Date() } },
    include: { votes: true },
  });
  for (const p of expired) {
    const yes = p.votes.filter((v) => v.value === "yes").length;
    const no = p.votes.length - yes;
    await settle(p, trip, yes > no ? "approved_by_vote" : "rejected_by_vote");
  }
}

// The trip in the URL; requireTripMember has already checked membership.
const loadTrip = (req) => prisma.trip.findUnique({ where: { id: req.tripId } });

// UC-19 / FR-33 View proposals: open ones first (soonest deadline first), then decided ones
router.get("/trips/:tripId/proposals", requireAuth, requireTripMember, async (req, res) => {
  const trip = await loadTrip(req);
  await settleExpired(trip);

  const proposals = await prisma.proposal.findMany({
    where: { tripId: trip.id },
    include: { votes: { include: { membership: { include: { user: { select: { name: true } } } } } } },
  });
  const memberCount = await prisma.membership.count({ where: { tripId: trip.id, ...ACTIVE } });
  const activities = await prisma.activity.findMany({ where: { tripId: trip.id } });

  const result = proposals.map((p) => {
    const yes = p.votes.filter((v) => v.value === "yes").map((v) => v.membership.user.name);
    const no = p.votes.filter((v) => v.value === "no").map((v) => v.membership.user.name);
    const mine = p.votes.find((v) => v.membershipId === req.membership.id);
    return {
      id: p.id,
      name: p.name,
      day: p.day,
      startTime: p.startTime,
      durationMin: p.durationMin,
      place: p.place,
      lat: p.lat,
      lng: p.lng,
      notes: p.notes,
      links: p.links,
      reason: p.reason,
      proposedBy: p.proposedBy,
      status: p.status,
      statusLabel: p.status === "open" ? "Open" : STATUS_LABELS[p.status],
      deadline: p.deadline,
      decidedAt: p.decidedAt,
      yes,
      no,
      notVoted: Math.max(0, memberCount - p.votes.length),
      myVote: mine ? mine.value : null,
      overlapsWith:
        p.status === "open"
          ? activities.filter((a) => overlaps(p, a)).map((a) => `${a.name} (${timeRange(a)})`)
          : [],
    };
  });

  const open = result
    .filter((p) => p.status === "open")
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline) || a.startTime.localeCompare(b.startTime));
  const decided = result
    .filter((p) => p.status !== "open")
    .sort((a, b) => new Date(b.decidedAt) - new Date(a.decidedAt));
  res.json({ proposals: [...open, ...decided] });
});

// UC-18 / FR-32 Propose an activity
router.post("/trips/:tripId/proposals", requireAuth, requireTripMember, async (req, res) => {
  const trip = await loadTrip(req);

  const errors = validateActivity(req.body, trip);
  if (!errors.day && req.body.day <= todayLocal()) {
    errors.day = "Activities must be proposed at least one day ahead";
  }
  const reason = (req.body.reason || "").trim();
  if (reason.length > 500) errors.reason = "Reason must be 500 characters or fewer";
  if (Object.keys(errors).length > 0) return res.status(400).json({ errors });

  const data = cleanActivity(req.body);
  const sameDay = await prisma.activity.findMany({ where: { tripId: trip.id, day: data.day } });
  const clashes = sameDay.filter((a) => overlaps(data, a));
  if (clashes.length > 0 && !req.body.confirmOverlap) {
    return res.status(409).json({
      overlap: true,
      message: "This overlaps with " + clashes.map((a) => `${a.name} (${timeRange(a)})`).join(", "),
    });
  }

  const proposal = await prisma.proposal.create({
    data: {
      ...data,
      reason: reason || null,
      tripId: trip.id,
      proposedBy: req.user.name,
      status: "open",
      deadline: new Date(`${data.day}T00:00:00`), // 00:00 on the activity's day (local time)
    },
  });
  tellTrip(trip.id, "proposal:created");
  await notifyTrip(trip.id, { except: [req.user.id], type: "proposal_created",
    message: `${req.user.name} proposed ${proposal.name} on ${dayName(proposal.day)} in “${trip.name}”. Vote before ${dayName(proposal.day)} 00:00` });
  res.status(201).json(proposal);
});

// Finds the proposal in the URL with its trip and votes, or answers 404
// Non-members get 404, like a missing proposal, so ids can't be probed (NFR-03).
async function loadProposal(req, res) {
  const id = parseId(req.params.id);
  const proposal = id
    ? await prisma.proposal.findUnique({ where: { id }, include: { trip: true, votes: true } })
    : null;
  const membership = proposal
    ? await prisma.membership.findUnique({ where: { tripId_userId: { tripId: proposal.tripId, userId: req.user.id } } })
    : null;
  if (!proposal || !isActive(membership)) {
    res.status(404).json({ error: "This proposal no longer exists" });
    return null;
  }
  req.membership = membership;
  return proposal;
}

// UC-19 / FR-34, FR-35 Vote, or change a vote
router.post("/proposals/:id/vote", requireAuth, async (req, res) => {
  let proposal = await loadProposal(req, res);
  if (!proposal) return;
  await settleExpired(proposal.trip);
  proposal = await prisma.proposal.findUnique({ where: { id: proposal.id } });

  if (proposal.status !== "open") {
    return res.status(409).json({ error: "Voting on this proposal is closed" });
  }
  const value = req.body.value;
  if (value !== "yes" && value !== "no") {
    return res.status(400).json({ error: "Choose Yes or No" });
  }
  // One vote per member: a second vote replaces the first (FR-35)
  await prisma.vote.upsert({
    where: { proposalId_membershipId: { proposalId: proposal.id, membershipId: req.membership.id } },
    update: { value },
    create: { proposalId: proposal.id, membershipId: req.membership.id, value },
  });
  tellTrip(proposal.tripId, "vote:cast");
  res.json({ message: "Vote recorded" });
});

// UC-20 / FR-36 Organizer approves or rejects before the deadline
router.post("/proposals/:id/decide", requireAuth, async (req, res) => {
  let proposal = await loadProposal(req, res);
  if (!proposal) return;
  if (req.membership.role !== "organizer") {
    return res.status(403).json({ error: "Only the trip organizer can decide on proposals" });
  }
  await settleExpired(proposal.trip);
  proposal = await prisma.proposal.findUnique({ where: { id: proposal.id }, include: { trip: true } });

  if (proposal.status !== "open") {
    return res.status(409).json({ error: "This proposal has already been decided" });
  }
  const status = { approve: "approved_by_organizer", reject: "rejected_by_organizer" }[req.body.decision];
  if (!status) return res.status(400).json({ error: "Choose Approve or Reject" });

  const message = await settle(proposal, proposal.trip, status);
  if (!message) return res.status(409).json({ error: "This proposal has already been decided" });
  res.json({ message });
});

module.exports = router;