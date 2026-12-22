// Travio money logic (UC-22, UC-25, UC-26, UC-28).
// Plain functions with no database access, so they can be unit-tested on their own.
//
// All amounts are whole numbers of piastres (EGP 15.50 = 1550) so there are no
// floating-point rounding errors. Members are identified by their Membership id.

// ---------- Amount helpers ----------

/** Converts "15.50", "1,500" or 15.5 into piastres (1550, 150000, 1550). Returns null if invalid. */
function toPiastres(value) {
  const text = String(value).trim().replace(/,/g, "");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const pounds = Number(match[1]);
  const piastres = Number((match[2] || "").padEnd(2, "0"));
  return pounds * 100 + piastres;
}

/** Formats piastres for display: 150000 -> "EGP 1,500.00". */
function formatEGP(piastres) {
  const sign = piastres < 0 ? "-" : "";
  const abs = Math.abs(piastres);
  const pounds = Math.floor(abs / 100).toLocaleString("en-US");
  const rest = String(abs % 100).padStart(2, "0");
  return `${sign}EGP ${pounds}.${rest}`;
}

function isPositiveInt(n) {
  return Number.isInteger(n) && n > 0;
}

// ---------- Splitting an expense ----------

/**
 * Splits a total equally between members. Leftover piastres go one each to the
 * first members, so the shares always add up exactly to the total.
 * splitEqually(1000, [1, 2, 3]) -> 334, 333, 333
 */
function splitEqually(total, memberIds) {
  if (!isPositiveInt(total)) throw new Error("Amount must be a positive whole number of piastres");
  if (!Array.isArray(memberIds) || memberIds.length === 0) throw new Error("Choose at least one member to share the cost");
  if (new Set(memberIds).size !== memberIds.length) throw new Error("A member is listed twice");

  const base = Math.floor(total / memberIds.length);
  const remainder = total % memberIds.length;
  return memberIds.map((membershipId, i) => ({
    membershipId,
    amount: base + (i < remainder ? 1 : 0),
  }));
}

/**
 * Checks custom amounts before an expense is saved.
 * Returns { valid: true } or { valid: false, error: "message to show the user" }.
 */
function validateCustomSplit(total, shares) {
  if (!isPositiveInt(total)) return { valid: false, error: "Amount must be greater than zero" };
  if (!Array.isArray(shares) || shares.length === 0) return { valid: false, error: "Choose at least one member to share the cost" };

  const seen = new Set();
  let sum = 0;
  for (const share of shares) {
    if (seen.has(share.membershipId)) return { valid: false, error: "A member is listed twice" };
    seen.add(share.membershipId);
    if (!Number.isInteger(share.amount) || share.amount < 0) {
      return { valid: false, error: "Each share must be zero or more" };
    }
    sum += share.amount;
  }
  if (sum !== total) {
    return {
      valid: false,
      error: `Shares add up to ${formatEGP(sum)} but the expense is ${formatEGP(total)}`,
    };
  }
  return { valid: true };
}

// ---------- Balances ----------

/**
 * Works out each member's balance.
 * Positive = the group owes them money. Negative = they owe the group.
 *
 * expenses:   [{ paidById, amount, shares: [{ membershipId, amount }] }]
 * repayments: [{ fromId, toId, amount }]   (money paid outside Travio)
 * Returns [{ membershipId, balance }] in the same order as memberIds.
 */
function computeBalances(memberIds, expenses = [], repayments = []) {
  const balances = new Map(memberIds.map((id) => [id, 0]));
  const add = (id, amount) => {
    if (!balances.has(id)) throw new Error(`Unknown member ${id}`);
    balances.set(id, balances.get(id) + amount);
  };

  for (const expense of expenses) {
    add(expense.paidById, expense.amount); // they paid for everyone
    for (const share of expense.shares) add(share.membershipId, -share.amount); // their part of it
  }
  for (const r of repayments) {
    add(r.fromId, r.amount); // paying back reduces what they owe
    add(r.toId, -r.amount); // receiving reduces what they are owed
  }

  return memberIds.map((membershipId) => ({ membershipId, balance: balances.get(membershipId) }));
}

/**
 * Suggests who should pay whom to settle up. Greedy method: the person who owes
 * the most pays the person owed the most, repeated until everyone is at zero.
 * Uses at most (number of members - 1) transfers.
 * Returns [{ fromId, toId, amount }].
 */
function suggestRepayments(balances) {
  const total = balances.reduce((s, b) => s + b.balance, 0);
  if (total !== 0) throw new Error("Balances do not add up to zero");

  const creditors = balances.filter((b) => b.balance > 0).map((b) => ({ id: b.membershipId, left: b.balance }));
  const debtors = balances.filter((b) => b.balance < 0).map((b) => ({ id: b.membershipId, left: -b.balance }));
  // Stable sort keeps member order for ties, so results are predictable.
  creditors.sort((a, b) => b.left - a.left);
  debtors.sort((a, b) => b.left - a.left);

  const transfers = [];
  let c = 0;
  let d = 0;
  while (c < creditors.length && d < debtors.length) {
    const amount = Math.min(creditors[c].left, debtors[d].left);
    transfers.push({ fromId: debtors[d].id, toId: creditors[c].id, amount });
    creditors[c].left -= amount;
    debtors[d].left -= amount;
    if (creditors[c].left === 0) c++;
    if (debtors[d].left === 0) d++;
  }
  return transfers;
}

// ---------- Budgets ----------

/**
 * Compares spending with a budget limit (UC-26 alerts).
 * Returns { percent, level } where level is "ok", "warning" (reached alertPercent) or "over".
 */
function budgetStatus(spent, limit, alertPercent = 80) {
  if (!isPositiveInt(limit)) throw new Error("Budget limit must be greater than zero");
  const percent = Math.floor((spent * 100) / limit);
  let level = "ok";
  if (spent > limit) level = "over";
  else if (percent >= alertPercent) level = "warning";
  return { percent, level };
}

// FR-51: the most that `fromId` can repay `toId` without either balance changing sign:
// what the payer still owes the group, and no more than the receiver is still owed.
// 0 if the payer owes nothing or the receiver is owed nothing.
function maxRepayment(balances, fromId, toId) {
  const balanceOf = (id) => balances.find((b) => b.membershipId === id)?.balance ?? 0;
  return Math.max(0, Math.min(-balanceOf(fromId), balanceOf(toId)));
}

module.exports = {
  maxRepayment,
  toPiastres,
  formatEGP,
  splitEqually,
  validateCustomSplit,
  computeBalances,
  suggestRepayments,
  budgetStatus,
};