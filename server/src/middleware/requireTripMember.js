const prisma = require("../db");
const { parseId } = require("../lib/validate");
const { isActive } = require("../lib/members");

// Use on any route with :tripId. Lets the request through only if the
// logged-in user is a member of that trip, and sets req.membership.
// Non-members and removed members get 404 (not 403) so trip IDs can't be probed.
async function requireTripMember(req, res, next) {
  const tripId = parseId(req.params.tripId);
  if (!tripId) {
    return res.status(404).json({ error: "Trip not found" });
  }

  const membership = await prisma.membership.findUnique({
    where: { tripId_userId: { tripId, userId: req.user.id } },
  });
  if (!isActive(membership)) {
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
