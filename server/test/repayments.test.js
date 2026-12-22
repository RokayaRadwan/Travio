// FR-51: how much one member can repay another without anyone ending up owing the
// other way round.
const test = require("node:test");
const assert = require("node:assert/strict");
const { maxRepayment } = require("../src/lib/money");

// 1 is owed 1,000; 2 owes 600; 3 owes 400 (piastres).
const balances = [
  { membershipId: 1, balance: 1000 },
  { membershipId: 2, balance: -600 },
  { membershipId: 3, balance: -400 },
];

test("up to what the payer still owes", () => {
  assert.equal(maxRepayment(balances, 2, 1), 600);
  assert.equal(maxRepayment(balances, 3, 1), 400);
});

test("no more than the receiver is still owed", () => {
  const twoCreditors = [
    { membershipId: 1, balance: 300 },
    { membershipId: 4, balance: 700 },
    { membershipId: 2, balance: -1000 },
  ];
  assert.equal(maxRepayment(twoCreditors, 2, 1), 300);
});

test("nothing when the payer owes nothing or the receiver is owed nothing", () => {
  assert.equal(maxRepayment(balances, 1, 2), 0);
  assert.equal(maxRepayment(balances, 2, 3), 0);
  assert.equal(maxRepayment([], 1, 2), 0);
});
