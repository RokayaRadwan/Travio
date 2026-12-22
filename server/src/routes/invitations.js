// UC-10 Respond to invitation: preview, accept (FR-14) and decline (FR-15) via the link,
// and the list of invitations emailed to you (the Home side menu's Invitations page).
const express = require("express");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { rejectAdmin } = require("../middleware/requireAdmin");
const { invitationStatus } = require("../lib/validate");
const { ACTIVE, isActive } = require("../lib/members");
const { notify, tripName } = require("../lib/notify");

const router = express.Router();

const STATUS_MESSAGES = {
  used: "This invite link has already been used. Ask the organizer for a new one.",
  declined: "This invitation was declined. Ask the organizer for a new one if you change your mind.",
  expired: "This invite link has expired. Ask the organizer for a new one.",
};

// Your pending invitations: the ones emailed to your address (FR-13) that are still
// open, newest first, one per trip, leaving out trips you already belong to.
router.get("/", requireAuth, async (req, res) => {
  const rows = await prisma.invitation.findMany({
    where: { email: req.user.email, usedAt: null, declinedAt: null, expiresAt: { gt: new Date() } },
    include: {
      trip: {
        select: {
          id: true, name: true, destination: true, startDate: true, endDate: true,
          _count: { select: { memberships: { where: ACTIVE } } },
          memberships: { where: { userId: req.user.id, ...ACTIVE }, select: { id: true } },
        },
      },
      sentBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const seen = new Set();
  const invitations = [];
  for (const inv of rows) {
    if (inv.trip.memberships.length > 0 || seen.has(inv.tripId)) continue;
    seen.add(inv.tripId);
    const { _count, memberships, ...trip } = inv.trip;
    invitations.push({
      id: inv.id,
      token: inv.token,
      invitedBy: inv.sentBy.name,
      createdAt: inv.createdAt,
      expiresAt: inv.expiresAt,
      trip: { ...trip, memberCount: _count.memberships },
    });
  }
  res.json({ invitations });
});

// Public: lets a visitor see which trip the link is for before logging in.
// Shows the member count, not member names, since anyone with the link can see it.
router.get("/:token", async (req, res) => {
  const invitation = await prisma.invitation.findUnique({
    where: { token: req.params.token },
    include: {
      trip: {
        select: {
          name: true, destination: true, startDate: true, endDate: true,
          _count: { select: { memberships: { where: ACTIVE } } },
        },
      },
      sentBy: { select: { name: true } },
    },
  });
  if (!invitation) return res.status(404).json({ error: "This invite link is not valid" });

  const status = invitationStatus(invitation);
  const { _count, ...trip } = invitation.trip;
  res.json({
    invitation: {
      status,
      message: STATUS_MESSAGES[status] || null,
      invitedBy: invitation.sentBy.name,
      expiresAt: invitation.expiresAt,
      trip: { ...trip, memberCount: _count.memberships },
    },
  });
});

// Logged in: accept the link and become a participant.
router.post("/:token/accept", requireAuth, rejectAdmin, async (req, res) => {
  const result = await prisma.$transaction(async (tx) => {
    const invitation = await tx.invitation.findUnique({ where: { token: req.params.token } });
    if (!invitation) return { status: 404, body: { error: "This invite link is not valid" } };

    const existing = await tx.membership.findUnique({
      where: { tripId_userId: { tripId: invitation.tripId, userId: req.user.id } },
    });
    if (isActive(existing)) {
      // Already in the trip: don't use up the link, just send them to it.
      return { status: 200, body: { tripId: invitation.tripId, alreadyMember: true } };
    }

    const status = invitationStatus(invitation);
    if (status !== "valid") return { status: 410, body: { error: STATUS_MESSAGES[status] } };

    // Claim the link only if nobody else has accepted or declined it (guards
    // against two requests on the same link at the same moment).
    const claimed = await tx.invitation.updateMany({
      where: { id: invitation.id, usedAt: null, declinedAt: null },
      data: { usedAt: new Date(), acceptedById: req.user.id },
    });
    if (claimed.count !== 1) return { status: 410, body: { error: STATUS_MESSAGES.used } };

    if (existing) {
      // Removed earlier and invited again: they get their old membership back,
      // so their past expenses are theirs again.
      await tx.membership.update({
        where: { id: existing.id },
        data: { removedAt: null, joinedAt: new Date(), role: "participant" },
      });
    } else {
      await tx.membership.create({
        data: { tripId: invitation.tripId, userId: req.user.id, role: "participant" },
      });
    }
    return { status: 201, body: { tripId: invitation.tripId, alreadyMember: false }, sentById: invitation.sentById };
  });

  // Tell whoever sent the invitation that it was used (FR-10).
  if (result.sentById) {
    const name = await tripName(result.body.tripId);
    await notify([result.sentById], { tripId: result.body.tripId, type: "member_joined", message: `${req.user.name} joined “${name}”` });
  }
  res.status(result.status).json(result.body);
});

// Logged in: decline the invitation (FR-15). The link stops working; no membership is added.
router.post("/:token/decline", requireAuth, async (req, res) => {
  const invitation = await prisma.invitation.findUnique({ where: { token: req.params.token } });
  if (!invitation) return res.status(404).json({ error: "This invite link is not valid" });

  const status = invitationStatus(invitation);
  if (status !== "valid") return res.status(410).json({ error: STATUS_MESSAGES[status] });

  const claimed = await prisma.invitation.updateMany({
    where: { id: invitation.id, usedAt: null, declinedAt: null },
    data: { declinedAt: new Date() },
  });
  if (claimed.count !== 1) return res.status(410).json({ error: STATUS_MESSAGES.used });
  const name = await tripName(invitation.tripId);
  await notify([invitation.sentById], { tripId: invitation.tripId, type: "invitation_declined", message: `${req.user.name} declined the invitation to “${name}”` });
  res.json({ declined: true });
});

module.exports = router;
