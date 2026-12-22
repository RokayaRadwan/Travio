// Notifications behind the bell (UC-07, FR-10): invitations, changes to your trips
// and budget alerts. Routes call these after their change is saved. A notification
// that can't be saved is logged and skipped: it never undoes or fails the change.
const prisma = require("../db");
const { tellUser } = require("../live");
const { budgetStatus } = require("./money");

const tripLink = (tripId) => `/trips/${tripId}`;

// "2027-05-03" -> "Mon 3 May", as the itinerary shows a day.
const dayName = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

// One notification for each of these users. Every member's open bell updates live.
async function notify(userIds, { tripId = null, type, message, link = tripId ? tripLink(tripId) : null }) {
  if (!prisma.notification) return; // the unit tests' stand-in databases have no notifications
  const ids = [...new Set(userIds)].filter(Boolean);
  if (ids.length === 0) return;
  try {
    await prisma.notification.createMany({ data: ids.map((userId) => ({ userId, tripId, type, message, link })) });
    ids.forEach((userId) => tellUser(userId, "notification:new"));
  } catch (err) {
    console.error("Couldn't save notifications:", err.message);
  }
}

// The trip's active members, except `except` (user ids: usually whoever made the change).
async function notifyTrip(tripId, { except = [], ...note }) {
  if (!prisma.notification) return;
  try {
    const members = await prisma.membership.findMany({ where: { tripId, removedAt: null }, select: { userId: true } });
    await notify(members.map((m) => m.userId).filter((id) => !except.includes(id)), { tripId, ...note });
  } catch (err) {
    console.error("Couldn't notify the trip's members:", err.message);
  }
}

// The trip's name, for a notification's sentence.
async function tripName(tripId) {
  if (!prisma.notification) return "";
  const trip = await prisma.trip.findUnique({ where: { id: tripId }, select: { name: true } });
  return trip?.name ?? "";
}

// The user ids of these memberships (expenses and repayments name memberships).
async function usersOf(membershipIds) {
  if (!prisma.notification) return {};
  const rows = await prisma.membership.findMany({ where: { id: { in: membershipIds } }, select: { id: true, userId: true } });
  return Object.fromEntries(rows.map((m) => [m.id, m.userId]));
}

// Budgets that reached their alert level or went over because of this change (FR-54),
// not ones that were there already: an expense of `added` replaced one of `removed`
// (each { amount, category } or null). `budgets` come from budgetsWithStatus().
function newlyAlerted(budgets, added, removed) {
  const counts = (expense, budget) => expense && (budget.category === null || expense.category === budget.category);
  return budgets.filter((b) => {
    if (b.level === "ok") return false;
    const before = b.spent - (counts(added, b) ? added.amount : 0) + (counts(removed, b) ? removed.amount : 0);
    return budgetStatus(Math.max(0, before), b.limitAmount, b.alertPercent).level !== b.level;
  });
}

const CATEGORY_NAMES = { accommodation: "Accommodation", food: "Food", transport: "Transport", entertainment: "Entertainment", other: "Other" };

// The Expenses tab's wording (SRS Figure 3.7): "Food has reached 85% of its budget".
function budgetAlertMessage(b) {
  const name = b.category ? CATEGORY_NAMES[b.category] || b.category : "Whole trip";
  return b.level === "over" ? `${name} is over its budget (${b.percent}%)` : `${name} has reached ${b.percent}% of its budget`;
}

module.exports = { notify, notifyTrip, tripName, usersOf, newlyAlerted, budgetAlertMessage, tripLink, dayName };
