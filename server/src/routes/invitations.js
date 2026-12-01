// UC-10 Respond to invitation (accept via link).
const express = require("express");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { invitationStatus } = require("../lib/validate");

const router = express.Router();

const STATUS_MESSAGES = {
  used: "This invite link has already been used. Ask the organizer for a new one.",
  expired: "This invite link has expired. Ask the organizer for a new one.",
};

// Public: lets a visitor see which trip the link is for before logging in.
router.get("/:token", async (req, res) => {
  const invitation = await prisma.invitation.findUnique({
    where: { token: req.params.token },
    include: {
      trip: { select: { name: true, destination: true, startDate: true, endDate: true } },
      sentBy: { select: { name: true } },
    },
  });
  if (!invitation) return res.status(404).json({ error: "This invite link is not valid" });

  const status = invitationStatus(invitation);
  res.json({
    invitation: {
      status,
      message: STATUS_MESSAGES[status] || null,
      invitedBy: invitation.sentBy.name,
      trip: invitation.trip,
    },
  });
});

// Logged in: accept the link and become a participant.
router.post("/:token/accept", requireAuth, async (req, res) => {
  const result = await prisma.$transaction(async (tx) => {
    const invitation = await tx.invitation.findUnique({ where: { token: req.params.token } });
    if (!invitation) return { status: 404, body: { error: "This invite link is not valid" } };

    const existing = await tx.membership.findUnique({
      where: { tripId_userId: { tripId: invitation.tripId, userId: req.user.id } },
    });
    if (existing) {
      // Already in the trip: don't use up the link, just send them to it.
      return { status: 200, body: { tripId: invitation.tripId, alreadyMember: true } };
    }

    const status = invitationStatus(invitation);
    if (status !== "valid") return { status: 410, body: { error: STATUS_MESSAGES[status] } };

    // Claim the link only if nobody else has (guards against two people
    // accepting the same link at the same moment).
    const claimed = await tx.invitation.updateMany({
      where: { id: invitation.id, usedAt: null },
      data: { usedAt: new Date(), acceptedById: req.user.id },
    });
    if (claimed.count !== 1) return { status: 410, body: { error: STATUS_MESSAGES.used } };

    await tx.membership.create({
      data: { tripId: invitation.tripId, userId: req.user.id, role: "participant" },
    });
    return { status: 201, body: { tripId: invitation.tripId, alreadyMember: false } };
  });

  res.status(result.status).json(result.body);
});

module.exports = router;
