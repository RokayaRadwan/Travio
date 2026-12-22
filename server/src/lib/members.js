// Rules for removing a member (UC-12, FR-17, FR-59).
//
// A removed member's Membership is kept and marked with removedAt. Deleting it
// would also delete their expenses, shares and repayments (onDelete: Cascade),
// and the other members' balances would no longer add up to zero.
// Everywhere else, a Membership with removedAt set counts as "not a member".
const { computeBalances } = require("./money");

// Use in Prisma queries that should only see people still in the trip.
const ACTIVE = { removedAt: null };

const isActive = (membership) => Boolean(membership) && !membership.removedAt;

// Can this member be removed? Returns null if yes, else { status, error }.
function removalError(target, tripId, balance) {
  if (!isActive(target) || target.tripId !== tripId) return { status: 404, error: "Member not found" };
  if (target.role === "organizer") return { status: 400, error: "The organizer can't be removed from the trip" };
  if (balance !== 0) return { status: 409, error: "Settle this member's balance before removing them" };
  return null;
}

// Did someone who has since been removed pay for this expense or share it?
// Changing it would give them a new balance that nobody could settle.
function involvesRemoved(expense, removedIds) {
  return removedIds.has(expense.paidById) || expense.shares.some((s) => removedIds.has(s.membershipId));
}

// One member's balance in piastres. `db` is prisma or a transaction client.
async function balanceOf(db, tripId, membershipId) {
  const memberships = await db.membership.findMany({ where: { tripId }, select: { id: true } });
  const expenses = await db.expense.findMany({ where: { tripId }, include: { shares: true } });
  const repayments = await db.repayment.findMany({ where: { tripId, confirmedAt: { not: null } } }); // only confirmed ones count
  const balances = computeBalances(memberships.map((m) => m.id), expenses, repayments);
  return balances.find((b) => b.membershipId === membershipId)?.balance ?? 0;
}

module.exports = { ACTIVE, isActive, removalError, involvesRemoved, balanceOf };
