// UC-06 View my trips, UC-08 Create trip, UC-09 Invite members, UC-11 Edit trip details, UC-12 Remove member.
const express = require("express");
const crypto = require("crypto");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { rejectAdmin } = require("../middleware/requireAdmin");
const { requireTripMember, requireOrganizer } = require("../middleware/requireTripMember");
const { validateTrip, validateReport, normalizeEmail, parseId, EMAIL_RE } = require("../lib/validate");
const { ACTIVE, isActive, removalError, balanceOf } = require("../lib/members");
const { stopTripUpdates, tellTrip } = require("../live");
const { sendMail } = require("../lib/mail");
const { notify, notifyTrip, tripName } = require("../lib/notify");

const router = express.Router();
const INVITE_DAYS = 7;

router.use(requireAuth);

// UC-06: only trips the user is a member of, with their role in each.
router.get("/", async (req, res) => {
  const memberships = await prisma.membership.findMany({
    where: { userId: req.user.id, ...ACTIVE },
    include: {
      trip: { include: { _count: { select: { memberships: { where: ACTIVE } } } } },
    },
    orderBy: { trip: { startDate: "asc" } },
  });

  res.json({
    trips: memberships.map(({ role, trip }) => ({
      id: trip.id,
      name: trip.name,
      destination: trip.destination,
      description: trip.description,
      startDate: trip.startDate,
      endDate: trip.endDate,
      memberCount: trip._count.memberships,
      role,
    })),
  });
});

// UC-08: the creator becomes the organizer. Trip and membership are saved
// together (nested write = one transaction), so there is never a trip
// without an organizer.
router.post("/", rejectAdmin, async (req, res) => {
  const { data, errors } = validateTrip(req.body);
  if (errors) return res.status(400).json({ error: "Please fix the highlighted fields", fields: errors });

  const trip = await prisma.trip.create({
    data: {
      ...data,
      memberships: { create: { userId: req.user.id, role: "organizer" } },
    },
  });

  res.status(201).json({ trip: { ...trip, role: "organizer", memberCount: 1 } });
});

// Trip details and member list — members only.
router.get("/:tripId", requireTripMember, async (req, res) => {
  const trip = await prisma.trip.findUnique({
    where: { id: req.tripId },
    include: {
      memberships: {
        where: ACTIVE,
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  res.json({
    trip: {
      id: trip.id,
      name: trip.name,
      destination: trip.destination,
      description: trip.description,
      startDate: trip.startDate,
      endDate: trip.endDate,
      role: req.membership.role,
      members: trip.memberships.map((m) => ({
        membershipId: m.id,
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
    },
  });
});

// UC-11: organizer edits the trip's name, destination, dates and description (FR-16).
// New dates that leave out days with activities or open proposals on them are refused
// (409, listing them) until the organizer confirms with deleteOutside: true. Then those
// activities and proposals are deleted with the change. Decided proposals stay as history.
router.put("/:tripId", requireTripMember, requireOrganizer, async (req, res) => {
  const { data, errors } = validateTrip(req.body);
  if (errors) return res.status(400).json({ error: "Please fix the highlighted fields", fields: errors });

  const outside = outsideDays(data.startDate, data.endDate);
  const activityWhere = { tripId: req.tripId, ...outside };
  const proposalWhere = { tripId: req.tripId, status: "open", ...outside };
  const listed = { select: { id: true, name: true, day: true, startTime: true }, orderBy: [{ day: "asc" }, { startTime: "asc" }] };

  const result = await prisma.$transaction(async (tx) => {
    const activities = await tx.activity.findMany({ where: activityWhere, ...listed });
    const proposals = await tx.proposal.findMany({ where: proposalWhere, ...listed });
    const lost = activities.length + proposals.length > 0;
    if (lost && req.body?.deleteOutside !== true) return { conflict: { activities, proposals } };

    if (lost) {
      await tx.activity.deleteMany({ where: activityWhere });
      await tx.proposal.deleteMany({ where: proposalWhere }); // their votes go with them
    }
    const trip = await tx.trip.update({ where: { id: req.tripId }, data });
    return { trip, deleted: { activities: activities.length, proposals: proposals.length } };
  });

  if (result.conflict) {
    return res.status(409).json({
      error: "Some plans are on days you're removing",
      outside: result.conflict,
    });
  }
  const { trip, deleted } = result;
  if (deleted.activities) tellTrip(trip.id, "activity:deleted");
  if (deleted.proposals) tellTrip(trip.id, "proposal:decided");
  await notifyTrip(trip.id, { except: [req.user.id], type: "trip_changed", message: `${req.user.name} changed the details of “${trip.name}”` });

  res.json({
    trip: {
      id: trip.id,
      name: trip.name,
      destination: trip.destination,
      description: trip.description,
      startDate: trip.startDate,
      endDate: trip.endDate,
      role: req.membership.role,
    },
    deleted,
  });
});

// Prisma filter for activities or proposals on days outside start..end. Days are
// stored as "YYYY-MM-DD", which sort as text in date order.
function outsideDays(startDate, endDate) {
  const day = (date) => date.toISOString().slice(0, 10);
  return { OR: [{ day: { lt: day(startDate) } }, { day: { gt: day(endDate) } }] };
}

// UC-09: organizer creates a single-use invite link that expires in 7 days. With an
// email address, the link is also sent there (FR-13); anyone with the link can still use it.
router.post("/:tripId/invitations", requireTripMember, requireOrganizer, async (req, res) => {
  const email = req.body?.email ? normalizeEmail(req.body.email) : null;
  if (email && !EMAIL_RE.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address", fields: { email: "Enter a valid email address" } });
  }

  const invitation = await prisma.invitation.create({
    data: {
      tripId: req.tripId,
      sentById: req.user.id,
      email,
      token: crypto.randomBytes(32).toString("base64url"),
      expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  let emailed = false;
  if (email) {
    const trip = await prisma.trip.findUnique({ where: { id: req.tripId } });
    // Someone who already has an account also sees it behind their bell (FR-10).
    const invitee = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (invitee) {
      await notify([invitee.id], { tripId: null, type: "invited", message: `${req.user.name} invited you to “${trip.name}”`, link: `/join/${invitation.token}` });
    }
    try {
      await sendMail({
        to: email,
        subject: `${req.user.name} invited you to “${trip.name}” on Travio`,
        text: `Hi,\n\n${req.user.name} invited you to join “${trip.name}” (${trip.destination}) on Travio, ` +
          `where the group plans the itinerary, votes on activities and splits expenses.\n\n` +
          `Open this link to join. It works once and expires in ${INVITE_DAYS} days:\n\n${joinLink(invitation.token)}\n\n` +
          "If you don't know them, ignore this email.",
      });
      emailed = true;
    } catch (err) {
      console.error("Couldn't send the invitation email:", err.message);
    }
  }

  res.status(201).json({ invitation: publicInvitation(invitation), emailed });
});

const joinLink = (token) => `${process.env.CLIENT_URL || "http://localhost:5173"}/join/${token}`;
const publicInvitation = (inv) => ({
  id: inv.id,
  email: inv.email,
  createdAt: inv.createdAt,
  expiresAt: inv.expiresAt,
  link: joinLink(inv.token),
});

// UC-09: the organizer's pending invitations (not accepted, declined or expired), newest first.
router.get("/:tripId/invitations", requireTripMember, requireOrganizer, async (req, res) => {
  const pending = await prisma.invitation.findMany({
    where: { tripId: req.tripId, usedAt: null, declinedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  res.json({ invitations: pending.map(publicInvitation) });
});

// UC-09: the organizer cancels a pending invitation; its link stops working.
router.delete("/:tripId/invitations/:invitationId", requireTripMember, requireOrganizer, async (req, res) => {
  const invitationId = parseId(req.params.invitationId);
  const invitation = invitationId ? await prisma.invitation.findUnique({ where: { id: invitationId } }) : null;
  if (!invitation || invitation.tripId !== req.tripId) {
    return res.status(404).json({ error: "Invitation not found" });
  }
  if (invitation.usedAt) {
    return res.status(409).json({ error: "This invitation was already accepted" });
  }
  await prisma.invitation.delete({ where: { id: invitation.id } });
  res.status(204).end();
});

// UC-12: organizer removes a participant. The organizer can't be removed, and
// neither can someone whose balance isn't settled (FR-59). The membership is
// marked as removed, not deleted: see lib/members.js.
router.delete("/:tripId/members/:membershipId", requireTripMember, requireOrganizer, async (req, res) => {
  const membershipId = parseId(req.params.membershipId);

  let removedUserId = null;
  const problem = await prisma.$transaction(async (tx) => {
    const target = membershipId ? await tx.membership.findUnique({ where: { id: membershipId } }) : null;
    const inThisTrip = isActive(target) && target.tripId === req.tripId;
    const balance = inThisTrip ? await balanceOf(tx, req.tripId, target.id) : 0;

    const error = removalError(target, req.tripId, balance);
    if (error) return error;

    await tx.membership.update({ where: { id: target.id }, data: { removedAt: new Date() } });
    // Their votes no longer count on proposals that are still open.
    await tx.vote.deleteMany({ where: { membershipId: target.id, proposal: { status: "open" } } });
    // Repayments to or from them that nobody confirmed are dropped (FR-51).
    await tx.repayment.deleteMany({
      where: { tripId: req.tripId, confirmedAt: null, OR: [{ fromId: target.id }, { toId: target.id }] },
    });
    removedUserId = target.userId;
    return null;
  });

  if (problem) return res.status(problem.status).json({ error: problem.error });
  stopTripUpdates(removedUserId, req.tripId);
  await notify([removedUserId], { type: "removed", message: `You were removed from “${await tripName(req.tripId)}”` });
  res.status(204).end();
});

// UC-30: a member reports another member of this trip for abuse; an administrator
// reviews it in the admin area. One open report per person about the same member.
router.post("/:tripId/reports", requireTripMember, async (req, res) => {
  const membershipId = parseId(req.body?.membershipId);
  const target = membershipId ? await prisma.membership.findUnique({ where: { id: membershipId } }) : null;
  if (!target || target.tripId !== req.tripId) return res.status(404).json({ error: "This member isn't in the trip" });
  if (target.userId === req.user.id) return res.status(400).json({ error: "You can't report yourself" });

  const { data, errors } = validateReport(req.body);
  if (errors) return res.status(400).json({ error: "Please fix the highlighted fields", fields: errors });

  const open = await prisma.report.findFirst({ where: { reporterId: req.user.id, reportedUserId: target.userId, status: "open" } });
  if (open) return res.status(409).json({ error: "You've already reported them. An administrator will review it." });

  await prisma.report.create({ data: { ...data, reporterId: req.user.id, reportedUserId: target.userId, tripId: req.tripId } });
  res.status(201).json({ ok: true });
});

module.exports = router;
