// Jana — Proposals and voting
// Routes for proposing activities, voting and deciding. Covers UC-18 to UC-20 and FR-32 to FR-38.

const express = require("express");
const { validateActivity, cleanActivity, overlaps, timeRange, tripDays } =
  require("./activities").helpers;

// Temporary stand-in for login and trip membership (Fouad's part).
// The page sends the chosen member's name in the x-user header.
// Replace with the real requireAuth / Membership check when it is merged.
const DEMO_MEMBERS = [
  { name: "Omar", role: "organizer" },
  { name: "Sara", role: "participant" },
  { name: "Youssef", role: "participant" },
];

function requireMember(req, res, next) {
  const member = DEMO_MEMBERS.find((m) => m.name === req.get("x-user"));
  if (!member) return res.status(403).json({ error: "You are not a member of this trip" });
  req.member = member;
  next();
}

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

module.exports = function proposalRoutes(prisma) {
  const router = express.Router();

  // Approves a proposal and adds its activity to the itinerary (FR-38).
  // Returns the message to show the organizer.
  async function approve(proposal, trip, status) {
    if (!tripDays(trip).includes(proposal.day)) {
      // FR-38 invalid case: the trip dates changed, so the activity cannot be added
      await prisma.proposal.update({
        where: { id: proposal.id },
        data: { status, decidedAt: new Date() },
      });
      return "Approved activity could not be added: its day is outside the trip dates";
    }
    // Save the decision and the new activity together, so one never exists without the other
    await prisma.$transaction(async (tx) => {
      const activity = await tx.activity.create({
        data: {
          tripId: proposal.tripId,
          name: proposal.name,
          day: proposal.day,
          startTime: proposal.startTime,
          durationMin: proposal.durationMin,
          place: proposal.place,
          notes: proposal.notes,
          links: proposal.links,
          proposedBy: proposal.proposedBy,
        },
      });
      await tx.proposal.update({
        where: { id: proposal.id },
        data: { status, decidedAt: new Date(), activityId: activity.id },
      });
    });
    return "Proposal approved and added to the itinerary";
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
      if (yes > no) await approve(p, trip, "approved_by_vote");
      else {
        await prisma.proposal.update({
          where: { id: p.id },
          data: { status: "rejected_by_vote", decidedAt: new Date() },
        });
      }
    }
  }

  async function loadTrip(req, res) {
    const tripId = Number(req.params.tripId);
    const trip = Number.isInteger(tripId)
      ? await prisma.trip.findUnique({ where: { id: tripId } })
      : null;
    if (!trip) res.status(404).json({ error: "Trip not found" });
    return trip;
  }

  // The demo members, so the page can offer "Viewing as"
  router.get("/demo-members", (req, res) => res.json(DEMO_MEMBERS));

  // UC-19 / FR-33 View proposals: open ones first (soonest deadline first), then decided ones
  router.get("/trips/:tripId/proposals", requireMember, async (req, res) => {
    const trip = await loadTrip(req, res);
    if (!trip) return;
    await settleExpired(trip);

    const proposals = await prisma.proposal.findMany({
      where: { tripId: trip.id },
      include: { votes: true },
    });
    const activities = await prisma.activity.findMany({ where: { tripId: trip.id } });

    const result = proposals.map((p) => {
      const yes = p.votes.filter((v) => v.value === "yes").map((v) => v.voter);
      const no = p.votes.filter((v) => v.value === "no").map((v) => v.voter);
      const mine = p.votes.find((v) => v.voter === req.member.name);
      return {
        id: p.id,
        name: p.name,
        day: p.day,
        startTime: p.startTime,
        durationMin: p.durationMin,
        place: p.place,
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
        notVoted: DEMO_MEMBERS.length - p.votes.length,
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
  router.post("/trips/:tripId/proposals", requireMember, async (req, res) => {
    const trip = await loadTrip(req, res);
    if (!trip) return;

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
        proposedBy: req.member.name,
        status: "open",
        deadline: new Date(`${data.day}T00:00:00`), // 00:00 on the activity's day (local time)
      },
    });
    res.status(201).json(proposal);
  });

  // Finds the proposal in the URL with its trip and votes, or answers 404
  async function loadProposal(req, res) {
    const id = Number(req.params.id);
    const proposal = Number.isInteger(id)
      ? await prisma.proposal.findUnique({ where: { id }, include: { trip: true, votes: true } })
      : null;
    if (!proposal) res.status(404).json({ error: "This proposal no longer exists" });
    return proposal;
  }

  // UC-19 / FR-34, FR-35 Vote, or change a vote
  router.post("/proposals/:id/vote", requireMember, async (req, res) => {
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
      where: { proposalId_voter: { proposalId: proposal.id, voter: req.member.name } },
      update: { value },
      create: { proposalId: proposal.id, voter: req.member.name, value },
    });
    res.json({ message: "Vote recorded" });
  });

  // UC-20 / FR-36 Organizer approves or rejects before the deadline
  router.post("/proposals/:id/decide", requireMember, async (req, res) => {
    if (req.member.role !== "organizer") {
      return res.status(403).json({ error: "Only the trip organizer can decide on proposals" });
    }
    let proposal = await loadProposal(req, res);
    if (!proposal) return;
    await settleExpired(proposal.trip);
    proposal = await prisma.proposal.findUnique({ where: { id: proposal.id }, include: { trip: true } });

    if (proposal.status !== "open") {
      return res.status(409).json({ error: "This proposal has already been decided" });
    }
    if (req.body.decision === "approve") {
      const message = await approve(proposal, proposal.trip, "approved_by_organizer");
      return res.json({ message });
    }
    if (req.body.decision === "reject") {
      await prisma.proposal.update({
        where: { id: proposal.id },
        data: { status: "rejected_by_organizer", decidedAt: new Date() },
      });
      return res.json({ message: "Proposal rejected" });
    }
    res.status(400).json({ error: "Choose Approve or Reject" });
  });

  return router;
};