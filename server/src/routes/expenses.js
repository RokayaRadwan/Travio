// Budget & expense management (Rokaya): UC-22 Add expense, UC-23 Edit or delete expense,
// UC-24 View expenses, UC-25 View budget and balances, UC-26 Set budgets,
// UC-27 Set personal budget, UC-28 Record repayment, and receipts (FR-44).
//
// Mounted in app.js as:  app.use("/api/trips/:tripId", expenseRoutes);
// so the paths below are /api/trips/:tripId/expenses, /balances, /repayments, /budgets,
// /personal-budget.
// All amounts in requests and responses are Int piastres (EGP 15.50 = 1550).
// After a change that other members should see, a route calls tellTrip() (FR-57).
const express = require("express");
const multer = require("multer");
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
  maxRepayment,
  formatEGP,
} = require("../lib/money");
const { MAX_BYTES, detectType, cleanName } = require("../lib/documents");
const { tellTrip } = require("../live");
const { notify, notifyTrip, tripName, usersOf, newlyAlerted, budgetAlertMessage } = require("../lib/notify");

const router = express.Router({ mergeParams: true });
router.use(requireAuth, requireTripMember); // req.user, req.tripId, req.membership

const CATEGORIES = ["accommodation", "food", "transport", "entertainment", "other"];
const MAX_AMOUNT = 100_000_000; // EGP 1,000,000: guards against typos like an extra zero or two

const isAmount = (n) => Number.isInteger(n) && n > 0 && n <= MAX_AMOUNT;

// FR-44: same file rules as trip documents (lib/documents.js), with the SRS wording.
const RECEIPT_ERROR = "Receipt must be JPG, PNG or PDF up to 5 MB";
const PERSONAL_ALERT_PERCENT = 80; // the personal bar turns amber here, like a trip budget's default

// The expense list never loads a receipt's file, only what's needed to show a link.
const WITH_DETAILS = { shares: true, receipt: { select: { name: true, mimeType: true, size: true } } };

// FR-57: other members with the trip open reload the Expenses tab.
const tellMoneyChanged = (tripId) => tellTrip(tripId, "expense:changed");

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
    receipt: expense.receipt ?? null, // { name, mimeType, size } or null (FR-44)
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

// Budget alerts for the whole trip and this category (shown by the client).
async function alertsFor(tripId, category) {
  return (await budgetsWithStatus(tripId)).filter(
    (b) => b.level !== "ok" && (b.category === null || b.category === category)
  );
}

// FR-10: after an expense is added or changed, the members sharing it hear about it,
// and everyone hears about a budget that has just reached its alert level or gone over.
async function notifyExpense(req, expense, before = null) {
  if (!prisma.notification) return; // the unit tests' stand-in databases
  const trip = { name: await tripName(req.tripId) };
  const users = await usersOf(expense.shares.map((s) => s.membershipId));
  for (const share of expense.shares) {
    const userId = users[share.membershipId];
    if (!userId || userId === req.user.id) continue;
    await notify([userId], {
      tripId: req.tripId,
      type: before ? "expense_changed" : "expense_added",
      message: `${req.user.name} ${before ? "changed" : "added"} ${expense.description} (${formatEGP(expense.amount)}) in “${trip.name}”: your share is ${formatEGP(share.amount)}`,
    });
  }
  const reached = newlyAlerted(await budgetsWithStatus(req.tripId), expense, before);
  for (const budget of reached) {
    await notifyTrip(req.tripId, { type: "budget_alert", message: `${budgetAlertMessage(budget)} in “${trip.name}”` });
  }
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
    prisma.expense.findMany({ where, include: WITH_DETAILS, orderBy: [{ expenseDate: "desc" }, { id: "desc" }] }),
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
    include: WITH_DETAILS,
  });

  const alerts = await alertsFor(req.tripId, expense.category);
  tellMoneyChanged(req.tripId);
  await notifyExpense(req, expense);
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
    include: WITH_DETAILS,
  });

  const alerts = await alertsFor(req.tripId, expense.category);
  tellMoneyChanged(req.tripId);
  await notifyExpense(req, expense, existing);
  res.json({ expense: publicExpense(expense, members, req.membership), alerts });
});

// ---------------------------------------------------------------------------
// UC-23 Delete expense: only the member who recorded it, or the organizer.
// Its shares and receipt are deleted with it (onDelete: Cascade).
// ---------------------------------------------------------------------------
router.delete("/expenses/:expenseId", async (req, res) => {
  const expense = await findChangeable(req, res);
  if (!expense) return;
  await prisma.expense.delete({ where: { id: expense.id } });
  tellMoneyChanged(req.tripId);
  res.status(204).end();
});

// ---------------------------------------------------------------------------
// FR-44 Receipts: one JPG, PNG or PDF of at most 5 MB per expense, in the form
// field "receipt". The client saves the expense first and then sends its receipt,
// so a refused receipt never stops the expense from being saved.
// Attaching or removing one follows the UC-23 rules (recorder or organizer);
// every member can open it.
// ---------------------------------------------------------------------------
const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  defParamCharset: "utf8", // Arabic file names
}).single("receipt");

function receiveReceipt(req, res, next) {
  receive(req, res, (err) => {
    if (err instanceof multer.MulterError) return res.status(400).json({ error: RECEIPT_ERROR, fields: { receipt: RECEIPT_ERROR } });
    if (err) return res.status(400).json({ error: "The upload didn't finish. Please try again." });
    next();
  });
}

// Attaching a new receipt replaces the old one.
router.put("/expenses/:expenseId/receipt", async (req, res, next) => {
  // Check the expense before reading the file, so a refused request uploads nothing.
  req.expense = await findChangeable(req, res);
  if (req.expense) next();
}, receiveReceipt, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose a receipt to upload", fields: { receipt: "Choose a receipt to upload" } });
  const type = detectType(req.file.buffer);
  if (!type) return res.status(400).json({ error: RECEIPT_ERROR, fields: { receipt: RECEIPT_ERROR } });

  const file = { name: cleanName(req.file.originalname, type), mimeType: type.mimeType, size: req.file.size, data: req.file.buffer };
  const receipt = await prisma.receipt.upsert({
    where: { expenseId: req.expense.id },
    create: { expenseId: req.expense.id, ...file },
    update: { ...file, createdAt: new Date() },
    select: { name: true, mimeType: true, size: true },
  });
  tellMoneyChanged(req.tripId);
  res.json({ receipt });
});

router.delete("/expenses/:expenseId/receipt", async (req, res) => {
  const expense = await findChangeable(req, res);
  if (!expense) return;
  await prisma.receipt.deleteMany({ where: { expenseId: expense.id } });
  tellMoneyChanged(req.tripId);
  res.status(204).end();
});

// Opens in the browser; ?download=1 saves it instead. Members only (router.use above).
router.get("/expenses/:expenseId/receipt", async (req, res) => {
  const expenseId = parseId(req.params.expenseId);
  const receipt = expenseId
    ? await prisma.receipt.findFirst({ where: { expenseId, expense: { tripId: req.tripId } } })
    : null;
  if (!receipt) return res.status(404).json({ error: "This receipt no longer exists" });

  res.attachment(receipt.name); // a safe Content-Disposition, also for Arabic names
  if (!req.query.download) {
    res.set("Content-Disposition", res.get("Content-Disposition").replace(/^attachment/, "inline"));
  }
  res.set({
    "Content-Type": receipt.mimeType,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  });
  res.send(Buffer.from(receipt.data));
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
    prisma.repayment.findMany({ where: { tripId: req.tripId }, orderBy: [{ paidAt: "desc" }, { id: "desc" }] }),
    budgetsWithStatus(req.tripId),
  ]);
  const ids = members.map((m) => m.membershipId);
  const nameOf = (id) => members.find((m) => m.membershipId === id)?.name ?? "Former member";
  const removed = removedIds(members);
  const me = req.membership;

  // Worked out for everyone, so the total is always zero; removed members were
  // settled when they left, so they aren't listed. Only confirmed repayments count.
  const active = new Set(activeIds(members));
  const balances = computeBalances(ids, expenses, repayments.filter(isConfirmed));
  const suggested = suggestRepayments(balances);
  const waiting = repayments.filter((r) => !isConfirmed(r));
  const waitingBetween = (fromId, toId) =>
    waiting.filter((r) => r.fromId === fromId && r.toId === toId).reduce((sum, r) => sum + r.amount, 0);

  const publicRepayment = (r) => ({
    id: r.id,
    fromId: r.fromId,
    fromName: nameOf(r.fromId),
    toId: r.toId,
    toName: nameOf(r.toId),
    amount: r.amount,
    paidAt: r.paidAt,
    confirmed: isConfirmed(r),
    canConfirm: !isConfirmed(r) && canConfirmRepayment(r, me),
    canDelete: canDeleteRepayment(r, me) && !removed.has(r.fromId) && !removed.has(r.toId),
  });

  res.json({
    totalSpent: expenses.reduce((sum, e) => sum + e.amount, 0),
    balances: balances.filter((b) => active.has(b.membershipId)).map((b) => ({ ...b, name: nameOf(b.membershipId) })),
    // waiting: recorded but not confirmed yet; left: what can still be recorded.
    suggested: suggested.map((t) => {
      const pending = waitingBetween(t.fromId, t.toId);
      return {
        ...t,
        fromName: nameOf(t.fromId),
        toName: nameOf(t.toId),
        waiting: pending,
        left: Math.max(0, t.amount - pending),
        canRecord: canRecordRepayment(t.fromId, me),
      };
    }),
    budgets,
    personal: personalBudget(me, expenses), // only ever the requester's own
    // FR-51: repayments waiting for the receiver, then those confirmed, newest first.
    waitingRepayments: waiting.map(publicRepayment),
    repayments: repayments.filter(isConfirmed).map(publicRepayment),
  });
});

// Who may do what with a repayment (FR-50, FR-51). The payer records it and the
// receiver confirms it, so both agree before the balances change. While it waits, the
// payer can withdraw it and the receiver can reject it. Once confirmed, the payer can
// still delete it (that only makes them owe more). The organizer can do all of these,
// to fix mistakes; a repayment the organizer records counts at once.
const isConfirmed = (r) => r.confirmedAt !== null;
const canRecordRepayment = (fromId, me) => fromId === me.id || me.role === "organizer";
const canConfirmRepayment = (r, me) => r.toId === me.id || me.role === "organizer";
const canDeleteRepayment = (r, me) =>
  r.fromId === me.id || me.role === "organizer" || (!isConfirmed(r) && r.toId === me.id);

// FR-56: the requester's private limit compared with the sum of their own shares.
// Returns { limitAmount: null, spent } when no limit is set.
function personalBudget(membership, expenses) {
  const spent = expenses
    .flatMap((e) => e.shares)
    .filter((s) => s.membershipId === membership.id)
    .reduce((sum, s) => sum + s.amount, 0);
  const limitAmount = membership.personalBudget ?? null;
  if (limitAmount === null) return { limitAmount, spent };
  return { limitAmount, spent, ...budgetStatus(spent, limitAmount, PERSONAL_ALERT_PERCENT) };
}

// ---------------------------------------------------------------------------
// UC-27 Set personal budget (FR-56). Body: { limitAmount } in piastres, or
// { limitAmount: null } to remove it. Saved on the requester's own membership,
// so nobody else can set or see it. Other members aren't told (nothing they see changed).
// ---------------------------------------------------------------------------
router.put("/personal-budget", async (req, res) => {
  const { limitAmount } = req.body || {};
  if (limitAmount !== null && !isAmount(limitAmount)) {
    const message = "Enter a limit greater than zero";
    return res.status(400).json({ error: "Please fix the highlighted fields", fields: { limitAmount: message } });
  }
  await prisma.membership.update({ where: { id: req.membership.id }, data: { personalBudget: limitAmount } });
  const expenses = await prisma.expense.findMany({ where: { tripId: req.tripId }, include: { shares: true } });
  res.json({ personal: personalBudget({ ...req.membership, personalBudget: limitAmount }, expenses) });
});

// ---------------------------------------------------------------------------
// UC-28 Record repayment, made outside Travio. Body: { fromId, toId, amount }.
// The payer records it, or the organizer. "Record" on a suggested repayment sends
// what is left of it, "Other amount" a part (FR-51). It counts once the receiver
// (or the organizer) confirms it; one the organizer records counts at once.
// The amount can't be more than the payer still owes or the receiver is still owed,
// counting repayments that are waiting, so nobody ends up owing the other way round
// and the same repayment can't be recorded twice.
// ---------------------------------------------------------------------------
router.post("/repayments", async (req, res) => {
  const { fromId, toId, amount } = req.body || {};
  const members = await loadMembers(req.tripId);
  const ids = activeIds(members);
  const fields = {};
  if (!ids.includes(fromId)) fields.fromId = "Choose who paid from the trip's members";
  if (!ids.includes(toId)) fields.toId = "Choose who received the money from the trip's members";
  if (!fields.fromId && !fields.toId && fromId === toId) fields.toId = "Someone can't repay themselves";
  if (!isAmount(amount)) fields.amount = "Enter an amount greater than zero";
  if (Object.keys(fields).length) return res.status(400).json({ error: "Please fix the highlighted fields", fields });

  if (!canRecordRepayment(fromId, req.membership)) {
    return res.status(403).json({ error: "Only the person who paid or the organizer can record a repayment" });
  }

  const [expenses, repayments] = await Promise.all([
    prisma.expense.findMany({ where: { tripId: req.tripId }, include: { shares: true } }),
    prisma.repayment.findMany({ where: { tripId: req.tripId } }),
  ]);
  const balances = computeBalances(members.map((m) => m.membershipId), expenses, repayments); // waiting ones too
  const max = maxRepayment(balances, fromId, toId);
  if (amount > max) {
    fields.amount = max > 0
      ? `Enter at most ${formatEGP(max)}, which is all that is still owed`
      : "There's nothing left to repay between these two members";
    return res.status(400).json({ error: "Please fix the highlighted fields", fields });
  }

  const confirmedAt = req.membership.role === "organizer" || toId === req.membership.id ? new Date() : null;
  const repayment = await prisma.repayment.create({ data: { tripId: req.tripId, fromId, toId, amount, confirmedAt } });
  tellMoneyChanged(req.tripId);
  const nameOf = (id) => members.find((m) => m.membershipId === id)?.name;
  const users = await usersOf([fromId, toId]);
  if (!confirmedAt) {
    await notify([users[toId]], { tripId: req.tripId, type: "repayment_recorded",
      message: `${nameOf(fromId)} recorded paying you ${formatEGP(amount)}. Confirm it on the Expenses tab` });
  } else {
    // It counts at once (the organizer or the receiver recorded it): tell the other people in it.
    await notify([users[fromId], users[toId]].filter((id) => id !== req.user.id), { tripId: req.tripId, type: "repayment_confirmed",
      message: `${req.user.name} recorded a repayment of ${formatEGP(amount)} from ${nameOf(fromId)} to ${nameOf(toId)}` });
  }
  res.status(201).json({ repayment: { ...repayment, confirmed: confirmedAt !== null } });
});

// Finds a repayment of this trip. Sends 404 or 409 and returns null otherwise.
async function findRepayment(req, res) {
  const id = parseId(req.params.repaymentId);
  const repayment = id ? await prisma.repayment.findFirst({ where: { id, tripId: req.tripId } }) : null;
  if (!repayment) {
    res.status(404).json({ error: "Repayment not found" });
    return null;
  }
  // A removed member left with a settled balance (FR-59); changing this would unsettle it.
  const removed = removedIds(await loadMembers(req.tripId));
  if (removed.has(repayment.fromId) || removed.has(repayment.toId)) {
    res.status(409).json({ error: "This repayment includes someone who was removed from the trip, so it can't be changed" });
    return null;
  }
  return repayment;
}

// ---------------------------------------------------------------------------
// FR-50 Confirm a repayment: the receiver, or the organizer. From then on it counts.
// ---------------------------------------------------------------------------
router.post("/repayments/:repaymentId/confirm", async (req, res) => {
  const repayment = await findRepayment(req, res);
  if (!repayment) return;
  if (!canConfirmRepayment(repayment, req.membership)) {
    return res.status(403).json({ error: "Only the person who received the money or the organizer can confirm this repayment" });
  }
  if (isConfirmed(repayment)) return res.status(409).json({ error: "This repayment is already confirmed" });
  await prisma.repayment.update({ where: { id: repayment.id }, data: { confirmedAt: new Date() } });
  tellMoneyChanged(req.tripId);
  const payer = (await usersOf([repayment.fromId]))[repayment.fromId];
  if (payer !== req.user.id) {
    await notify([payer], { tripId: req.tripId, type: "repayment_confirmed",
      message: `${req.user.name} confirmed your repayment of ${formatEGP(repayment.amount)}` });
  }
  res.status(204).end();
});

// ---------------------------------------------------------------------------
// FR-51 Delete a repayment: while it waits, the payer withdraws it or the receiver
// rejects it; once confirmed, the payer or the organizer deletes it to fix a mistake.
// Balances are worked out again without it.
// ---------------------------------------------------------------------------
router.delete("/repayments/:repaymentId", async (req, res) => {
  const repayment = await findRepayment(req, res);
  if (!repayment) return;
  if (!canDeleteRepayment(repayment, req.membership)) {
    return res.status(403).json({ error: "Only the person who paid or the organizer can delete this repayment" });
  }
  await prisma.repayment.delete({ where: { id: repayment.id } });
  tellMoneyChanged(req.tripId);
  res.status(204).end();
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
  tellMoneyChanged(req.tripId);
  res.json({ budget });
});

// UC-26: remove a budget limit (organizer only).
router.delete("/budgets/:budgetId", requireOrganizer, async (req, res) => {
  const budgetId = parseId(req.params.budgetId);
  const budget = budgetId ? await prisma.budget.findUnique({ where: { id: budgetId } }) : null;
  if (!budget || budget.tripId !== req.tripId) return res.status(404).json({ error: "Budget not found" });
  await prisma.budget.delete({ where: { id: budget.id } });
  tellMoneyChanged(req.tripId);
  res.status(204).end();
});

module.exports = router;
module.exports.validateExpense = validateExpense; // exported for unit tests
module.exports.personalBudget = personalBudget;