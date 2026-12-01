// Run from the server folder with:  npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  toPiastres,
  formatEGP,
  splitEqually,
  validateCustomSplit,
  computeBalances,
  suggestRepayments,
  budgetStatus,
} = require("../src/lib/money");

// Membership ids used in the SRS example (Figure 3.7)
const OMAR = 1, SARA = 2, YOUSSEF = 3, MONA = 4, KARIM = 5;
const ALL = [OMAR, SARA, YOUSSEF, MONA, KARIM];

test("toPiastres converts user input", () => {
  assert.equal(toPiastres("15.50"), 1550);
  assert.equal(toPiastres("15.5"), 1550);
  assert.equal(toPiastres("1,500"), 150000);
  assert.equal(toPiastres(20), 2000);
  assert.equal(toPiastres("abc"), null);
  assert.equal(toPiastres("-5"), null);
  assert.equal(toPiastres("1.234"), null);
});

test("formatEGP formats piastres", () => {
  assert.equal(formatEGP(150000), "EGP 1,500.00");
  assert.equal(formatEGP(1550), "EGP 15.50");
  assert.equal(formatEGP(-40000), "-EGP 400.00");
});

test("splitEqually divides evenly", () => {
  const shares = splitEqually(150000, ALL);
  assert.deepEqual(shares.map((s) => s.amount), [30000, 30000, 30000, 30000, 30000]);
});

test("splitEqually gives leftover piastres to the first members and keeps the total", () => {
  const shares = splitEqually(1000, [1, 2, 3]);
  assert.deepEqual(shares.map((s) => s.amount), [334, 333, 333]);
  assert.equal(shares.reduce((s, x) => s + x.amount, 0), 1000);
});

test("splitEqually rejects invalid input", () => {
  assert.throws(() => splitEqually(0, [1]), /positive/);
  assert.throws(() => splitEqually(100, []), /at least one/);
  assert.throws(() => splitEqually(100, [1, 1]), /twice/);
});

test("validateCustomSplit accepts shares that add up", () => {
  const result = validateCustomSplit(1500, [
    { membershipId: 1, amount: 1000 },
    { membershipId: 2, amount: 500 },
  ]);
  assert.deepEqual(result, { valid: true });
});

test("validateCustomSplit rejects shares that don't add up", () => {
  const result = validateCustomSplit(1500, [
    { membershipId: 1, amount: 1000 },
    { membershipId: 2, amount: 400 },
  ]);
  assert.equal(result.valid, false);
  assert.match(result.error, /EGP 14\.00 but the expense is EGP 15\.00/);
});

test("validateCustomSplit rejects negative, duplicate and empty shares", () => {
  assert.equal(validateCustomSplit(100, [{ membershipId: 1, amount: -1 }, { membershipId: 2, amount: 101 }]).valid, false);
  assert.equal(validateCustomSplit(100, [{ membershipId: 1, amount: 50 }, { membershipId: 1, amount: 50 }]).valid, false);
  assert.equal(validateCustomSplit(100, []).valid, false);
});

test("computeBalances: payer is owed, sharers owe", () => {
  const balances = computeBalances([1, 2, 3], [
    { paidById: 1, amount: 900, shares: splitEqually(900, [1, 2, 3]) },
  ]);
  assert.deepEqual(balances, [
    { membershipId: 1, balance: 600 },
    { membershipId: 2, balance: -300 },
    { membershipId: 3, balance: -300 },
  ]);
});

test("computeBalances: a recorded repayment settles the debt", () => {
  const balances = computeBalances(
    [1, 2],
    [{ paidById: 1, amount: 1000, shares: splitEqually(1000, [1, 2]) }],
    [{ fromId: 2, toId: 1, amount: 500 }]
  );
  assert.deepEqual(balances.map((b) => b.balance), [0, 0]);
});

test("computeBalances: balances always add up to zero", () => {
  const balances = computeBalances(ALL, [
    { paidById: OMAR, amount: 150000, shares: splitEqually(150000, ALL) },
    { paidById: SARA, amount: 33333, shares: splitEqually(33333, [SARA, MONA, KARIM]) },
  ]);
  assert.equal(balances.reduce((s, b) => s + b.balance, 0), 0);
});

test("computeBalances rejects an expense for someone outside the trip", () => {
  assert.throws(() => computeBalances([1, 2], [{ paidById: 9, amount: 100, shares: [] }]), /Unknown member/);
});

test("suggestRepayments reproduces the SRS example (Figure 3.7)", () => {
  // Omar +1,150, Sara +50, Youssef/Mona/Karim -400 each (in pounds)
  const balances = [
    { membershipId: OMAR, balance: 115000 },
    { membershipId: SARA, balance: 5000 },
    { membershipId: YOUSSEF, balance: -40000 },
    { membershipId: MONA, balance: -40000 },
    { membershipId: KARIM, balance: -40000 },
  ];
  assert.deepEqual(suggestRepayments(balances), [
    { fromId: YOUSSEF, toId: OMAR, amount: 40000 },
    { fromId: MONA, toId: OMAR, amount: 40000 },
    { fromId: KARIM, toId: OMAR, amount: 35000 },
    { fromId: KARIM, toId: SARA, amount: 5000 },
  ]);
});

test("suggestRepayments: nothing to do when everyone is settled", () => {
  assert.deepEqual(suggestRepayments([{ membershipId: 1, balance: 0 }, { membershipId: 2, balance: 0 }]), []);
});

test("suggestRepayments uses at most members - 1 transfers and settles everyone", () => {
  const balances = [
    { membershipId: 1, balance: 700 },
    { membershipId: 2, balance: -100 },
    { membershipId: 3, balance: 300 },
    { membershipId: 4, balance: -650 },
    { membershipId: 5, balance: -250 },
  ];
  const transfers = suggestRepayments(balances);
  assert.ok(transfers.length <= balances.length - 1);
  const after = computeBalances([1, 2, 3, 4, 5], [], transfers);
  balances.forEach((b, i) => assert.equal(b.balance + after[i].balance, 0));
});

test("suggestRepayments rejects balances that don't add up to zero", () => {
  assert.throws(() => suggestRepayments([{ membershipId: 1, balance: 10 }]), /zero/);
});

test("budgetStatus levels match the SRS example", () => {
  assert.deepEqual(budgetStatus(170000, 200000), { percent: 85, level: "warning" }); // Food 1,700 / 2,000
  assert.deepEqual(budgetStatus(60000, 100000), { percent: 60, level: "ok" });
  assert.deepEqual(budgetStatus(210000, 200000), { percent: 105, level: "over" });
  assert.throws(() => budgetStatus(100, 0), /greater than zero/);
});