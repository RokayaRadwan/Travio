const prisma = require("../db");

// Use on any route with :tripId. Lets the request through only if the
// logged-in user is a member of that trip, and sets req.membership.
// Non-members get 404 (not 403) so trip IDs can't be probed.
async function requireTripMember(req, res, next) {
  const tripId = Number(req.params.tripId);
  if (!Number.isInteger(tripId) || tripId <= 0) {
    return res.status(404).json({ error: "Trip not found" });
  }

  const membership = await prisma.membership.findUnique({
    where: { tripId_userId: { tripId, userId: req.user.id } },
  });
  if (!membership) {
    return res.status(404).json({ error: "Trip not found" });
  }

  req.tripId = tripId;
  req.membership = membership;
  next();
}

// Use after requireTripMember for organizer-only actions.
function requireOrganizer(req, res, next) {
  if (req.membership.role !== "organizer") {
    return res.status(403).json({ error: "Only the trip organizer can do this" });
  }
  next();
}

module.exports = { requireTripMember, requireOrganizer };
