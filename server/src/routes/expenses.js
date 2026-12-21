// Budget & expense management (Rokaya): UC-22 Add expense, UC-23 Edit or delete expense,
// UC-24 View expenses, UC-25 View budget and balances, UC-26 Set budgets,
// UC-28 Record repayment.
//
// Mounted in app.js as:  app.use("/api/trips/:tripId", expenseRoutes);
// so the paths below are /api/trips/:tripId/expenses, /balances, /repayments, /budgets.
// All amounts in requests and responses are Int piastres (EGP 15.50 = 1550).
const express = require("express");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { requireTripMember, requireOrganizer } = require("../middleware/requireTripMember");
const { parseId } = require("../lib/validate");
const { isActive, involvesRemoved } = require("../lib/members");
const {
  splitEqually,
  validateCustomSplit,
  computeBalances,
  suggestRepayments,
  budgetStatus,
} = require("../lib/money");

const router = express.Router({ mergeParams: true });
router.use(requireAuth, requireTripMember); // req.user, req.tripId, req.membership

const CATEGORIES = ["accommodation", "food", "transport", "entertainment", "other"];
const MAX_AMOUNT = 100_000_000; // EGP 1,000,000: guards against typos like an extra zero or two

const isAmount = (n) => Number.isInteger(n) && n > 0 && n <= MAX_AMOUNT;

// Everyone who is or was in the trip, with their names, in joining order. Removed
// members (UC-12) are included so past expenses keep their names and balances add
// up; use activeIds() for who can pay, share or be repaid now.
async function loadMembers(tripId) {
  const memberships = await prisma.membership.findMany({
    where: { tripId },
    include: { user: { select: { name: true } } },
    orderBy: { joinedAt: "asc" },
  });
  return memberships.map((m) => ({ membershipId: m.id, name: m.user.name, role: m.role, removed: !isActive(m) }));
}

const activeIds = (members) => members.filter((m) => !m.removed).map((m) => m.membershipId);
const removedIds = (members) => new Set(members.filter((m) => m.removed).map((m) => m.membershipId));

// UC-23: the person who recorded an expense, or the organizer, may change or delete it.
const canChange = (expense, me) => expense.recordedById === me.id || me.role === "organizer";

function publicExpense(expense, members, me) {
  const nameOf = (id) => members.find((m) => m.membershipId === id)?.name ?? "Former member";
  // Settled for good once someone in it has been removed (see findChangeable).
  const changeable = canChange(expense, me) && !involvesRemoved(expense, removedIds(members));
  return {
    id: expense.id,
    description: expense.description,
    amount: expense.amount,
    category: expense.category,
    categoryNote: expense.categoryNote, // what "other" means, e.g. "Souvenirs"
    expenseDate: expense.expenseDate,
    paidBy: { membershipId: expense.paidById, name: nameOf(expense.paidById) },
    recordedBy: { membershipId: expense.recordedById, name: nameOf(expense.recordedById) },
    canEdit: changeable,
    canDelete: changeable,
    shares: expense.shares.map((s) => ({ membershipId: s.membershipId, name: nameOf(s.membershipId), amount: s.amount })),
    createdAt: expense.createdAt,
  };
}

// Checks the body of POST /expenses. Returns { data } or { error, fields }.
function validateExpense(body, memberIds) {
  const fields = {};
  const b = body || {};
  const isMember = (id) => memberIds.includes(id);

  const description = typeof b.description === "string" ? b.description.trim() : "";
  if (!description) fields.description = "Enter a description";
  else if (description.length > 120) fields.description = "Keep the description under 120 characters";

  if (!isAmount(b.amount)) fields.amount = "Enter an amount greater than zero";

  if (!CATEGORIES.includes(b.category)) fields.category = "Choose a category";

  // "Other" needs a short note saying what it was; other categories don't keep one.
  let categoryNote = null;
  if (b.category === "other") {
    categoryNote = typeof b.categoryNote === "string" ? b.categoryNote.trim() : "";
    if (!categoryNote) fields.categoryNote = "Say what kind of expense this is, e.g. Souvenirs";
    else if (categoryNote.length > 40) fields.categoryNote = "Keep it under 40 characters";
  }

  const expenseDate = new Date(b.expenseDate);
  if (!b.expenseDate || Number.isNaN(expenseDate.getTime())) fields.expenseDate = "Enter a valid date";

  if (!isMember(b.paidById)) fields.paidById = "Choose who paid from the trip's members";

  let shares = null;
  if (!fields.amount) {
    if (b.split === "custom") {
      const list = Array.isArray(b.shares) ? b.shares : [];
      if (list.some((s) => !isMember(s?.membershipId))) {
        fields.shares = "Every share must belong to a member of this trip";
      } else {
        // Members with a 0 share aren't stored.
        const custom = list.map((s) => ({ membershipId: s.membershipId, amount: s.amount }));
        const check = validateCustomSplit(b.amount, custom);
        if (!check.valid) fields.shares = check.error;
        else shares = custom.filter((s) => s.amount > 0);
      }
    } else if (b.split === "equal") {
      // No list means "everyone on the trip".
      const ids = b.memberIds === undefined ? memberIds : b.memberIds;
      if (!Array.isArray(ids) || ids.length === 0) fields.shares = "Choose at least one member to share the cost";
      else if (!ids.every(isMember)) fields.shares = "Every share must belong to a member of this trip";
      else if (new Set(ids).size !== ids.length) fields.shares = "A member is listed twice";
      else shares = splitEqually(b.amount, ids);
    } else {
      fields.split = 'Choose "equal" or "custom"';
    }
  }

  if (Object.keys(fields).length) return { error: "Please fix the highlighted fields", fields };
  return {
    data: { description, amount: b.amount, category: b.category, categoryNote, expenseDate, paidById: b.paidById, shares },
  };
}

// Spending per budget (whole trip, or one category), with its alert level.
async function budgetsWithStatus(tripId) {
  const [budgets, totals] = await Promise.all([
    prisma.budget.findMany({ where: { tripId }, orderBy: { id: "asc" } }),
    prisma.expense.groupBy({ by: ["category"], where: { tripId }, _sum: { amount: true } }),
  ]);
  const spentIn = (category) =>
    totals
      .filter((t) => category === null || t.category === category)
      .reduce((sum, t) => sum + (t._sum.amount || 0), 0);

  return budgets.map((b) => {
    const spent = spentIn(b.category);
    return { id: b.id, category: b.category, limitAmount: b.limitAmount, alertPercent: b.alertPercent, spent, ...budgetStatus(spent, b.limitAmount, b.alertPercent) };
  });
}

// Budget alerts for the whole trip and this category (shown by the client;
// alert emails come later).
async function alertsFor(tripId, category) {
  return (await budgetsWithStatus(tripId)).filter(
    (b) => b.level !== "ok" && (b.category === null || b.category === category)
  );
}

// ---------------------------------------------------------------------------
// UC-24 View expenses, newest first. ?category=food and ?membershipId=3 filter
// the list (from the Budget screen: "selecting a category or balance").
// ---------------------------------------------------------------------------
router.get("/expenses", async (req, res) => {
  const where = { tripId: req.tripId };
  if (req.query.category) where.category = String(req.query.category);
  const filterMember = req.query.membershipId ? parseId(req.query.membershipId) : null;
  if (filterMember) where.OR = [{ paidById: filterMember }, { shares: { some: { membershipId: filterMember } } }];

  const [members, expenses] = await Promise.all([
    loadMembers(req.tripId),
    prisma.expense.findMany({ where, include: { shares: true }, orderBy: [{ expenseDate: "desc" }, { id: "desc" }] }),
  ]);

  res.json({ expenses: expenses.map((e) => publicExpense(e, members, req.membership)), categories: CATEGORIES });
});

// ---------------------------------------------------------------------------
// UC-22 Add expense.
// Body: { description, amount, category, categoryNote (only for "other"), expenseDate, paidById,
//         split: "equal", memberIds?: [membershipId]   (default: everyone)
//      or split: "custom", shares: [{ membershipId, amount }] }
// The expense and its shares are one nested write, which Prisma runs as a
// single transaction, so balances are never left half-updated.
// ---------------------------------------------------------------------------
router.post("/expenses", async (req, res) => {
  const members = await loadMembers(req.tripId);
  const { data, error, fields } = validateExpense(req.body, activeIds(members));
  if (error) return res.status(400).json({ error, fields });

  const expense = await prisma.expense.create({
    data: {
      tripId: req.tripId,
      paidById: data.paidById,
      recordedById: req.membership.id,
      description: data.description,
      amount: data.amount,
      category: data.category,
      categoryNote: data.categoryNote,
      expenseDate: data.expenseDate,
      shares: { create: data.shares },
    },
    include: { shares: true },
  });

  const alerts = await alertsFor(req.tripId, expense.category);
  res.status(201).json({ expense: publicExpense(expense, members, req.membership), alerts });
});

// Finds an expense of this trip that the requester may change. Sends 404/403/409
// and returns null otherwise.
async function findChangeable(req, res) {
  const expenseId = parseId(req.params.expenseId);
  const expense = expenseId ? await prisma.expense.findUnique({ where: { id: expenseId }, include: { shares: true } }) : null;
  if (!expense || expense.tripId !== req.tripId) {
    res.status(404).json({ error: "Expense not found" });
    return null;
  }
  if (!canChange(expense, req.membership)) {
    res.status(403).json({ error: "Only the person who recorded this expense or the organizer can change it" });
    return null;
  }
  if (involvesRemoved(expense, removedIds(await loadMembers(req.tripId)))) {
    res.status(409).json({ error: "This expense includes someone who was removed from the trip, so it can't be changed" });
    return null;
  }
  return expense;
}

// ---------------------------------------------------------------------------
// UC-23 Edit expense: same body and rules as Add. Its shares are replaced in
// the same nested write (one transaction). recordedById stays the original.
// ---------------------------------------------------------------------------
router.put("/expenses/:expenseId", async (req, res) => {
  const existing = await findChangeable(req, res);
  if (!existing) return;

  const members = await loadMembers(req.tripId);
  const { data, error, fields } = validateExpense(req.body, activeIds(members));
  if (error) return res.status(400).json({ error, fields });

  const expense = await prisma.expense.update({
    where: { id: existing.id },
    data: {
      paidById: data.paidById,
      description: data.description,
      amount: data.amount,
      category: data.category,
      categoryNote: data.categoryNote,
      expenseDate: data.expenseDate,
      shares: { deleteMany: {}, create: data.shares },
    },
    include: { shares: true },
  });

  const alerts = await alertsFor(req.tripId, expense.category);
  res.json({ expense: publicExpense(expense, members, req.membership), alerts });
});

// ---------------------------------------------------------------------------
// UC-23 Delete expense: only the member who recorded it, or the organizer.
// Its shares are deleted with it (onDelete: Cascade).
// ---------------------------------------------------------------------------
router.delete("/expenses/:expenseId", async (req, res) => {
  const expense = await findChangeable(req, res);
  if (!expense) return;
  await prisma.expense.delete({ where: { id: expense.id } });
  res.status(204).end();
});

// ---------------------------------------------------------------------------
// UC-25 View budget and balances.
// Balance: positive = the group owes them, negative = they owe the group.
// suggested: who pays whom to settle up, at most (members - 1) transfers.
// ---------------------------------------------------------------------------
router.get("/balances", async (req, res) => {
  const [members, expenses, repayments, budgets] = await Promise.all([
    loadMembers(req.tripId),
    prisma.expense.findMany({ where: { tripId: req.tripId }, include: { shares: true } }),
    prisma.repayment.findMany({ where: { tripId: req.tripId } }),
    budgetsWithStatus(req.tripId),
  ]);
  const ids = members.map((m) => m.membershipId);
  const nameOf = (id) => members.find((m) => m.membershipId === id)?.name ?? "Former member";

  // Worked out for everyone, so the total is always zero; removed members were
  // settled when they left, so they aren't listed.
  const active = new Set(activeIds(members));
  const balances = computeBalances(ids, expenses, repayments);
  const suggested = suggestRepayments(balances);

  res.json({
    totalSpent: expenses.reduce((sum, e) => sum + e.amount, 0),
    balances: balances.filter((b) => active.has(b.membershipId)).map((b) => ({ ...b, name: nameOf(b.membershipId) })),
    suggested: suggested.map((t) => ({ ...t, fromName: nameOf(t.fromId), toName: nameOf(t.toId) })),
    budgets,
  });
});

// ---------------------------------------------------------------------------
// UC-28 Record repayment, made outside Travio. Body: { fromId, toId, amount }.
// Any member can record one (e.g. tapping "Record" on a suggested repayment).
// ---------------------------------------------------------------------------
router.post("/repayments", async (req, res) => {
  const { fromId, toId, amount } = req.body || {};
  const ids = activeIds(await loadMembers(req.tripId));
  const fields = {};
  if (!ids.includes(fromId)) fields.fromId = "Choose who paid from the trip's members";
  if (!ids.includes(toId)) fields.toId = "Choose who received the money from the trip's members";
  if (!fields.fromId && !fields.toId && fromId === toId) fields.toId = "Someone can't repay themselves";
  if (!isAmount(amount)) fields.amount = "Enter an amount greater than zero";
  if (Object.keys(fields).length) return res.status(400).json({ error: "Please fix the highlighted fields", fields });

  const repayment = await prisma.repayment.create({ data: { tripId: req.tripId, fromId, toId, amount } });
  res.status(201).json({ repayment });
});

// ---------------------------------------------------------------------------
// UC-26 Set trip and category budgets (organizer only).
// Body: { category: null | "food" | ..., limitAmount, alertPercent? }
// null category = the whole-trip budget. Setting a budget that exists replaces it.
// ---------------------------------------------------------------------------
router.put("/budgets", requireOrganizer, async (req, res) => {
  const { category = null, limitAmount, alertPercent = 80 } = req.body || {};
  const fields = {};
  if (category !== null && !CATEGORIES.includes(category)) fields.category = "Choose a category, or none for the whole trip";
  if (!isAmount(limitAmount)) fields.limitAmount = "Enter a limit greater than zero";
  if (!Number.isInteger(alertPercent) || alertPercent < 1 || alertPercent > 100) fields.alertPercent = "Alert level must be between 1 and 100%";
  if (Object.keys(fields).length) return res.status(400).json({ error: "Please fix the highlighted fields", fields });

  const existing = await prisma.budget.findFirst({ where: { tripId: req.tripId, category } });
  const budget = existing
    ? await prisma.budget.update({ where: { id: existing.id }, data: { limitAmount, alertPercent } })
    : await prisma.budget.create({ data: { tripId: req.tripId, category, limitAmount, alertPercent } });
  res.json({ budget });
});

// UC-26: remove a budget limit (organizer only).
router.delete("/budgets/:budgetId", requireOrganizer, async (req, res) => {
  const budgetId = parseId(req.params.budgetId);
  const budget = budgetId ? await prisma.budget.findUnique({ where: { id: budgetId } }) : null;
  if (!budget || budget.tripId !== req.tripId) return res.status(404).json({ error: "Budget not found" });
  await prisma.budget.delete({ where: { id: budget.id } });
  res.status(204).end();
});

module.exports = router;
module.exports.validateExpense = validateExpense; // exported for unit tests