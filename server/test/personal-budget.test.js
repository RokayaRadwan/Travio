// FR-56 personal budget: the requester's own limit against the total of their own shares.
// src/db.js is swapped for an empty stand-in: personalBudget() doesn't touch the database.
const test = require("node:test");
const assert = require("node:assert/strict");

const dbPath = require.resolve("../src/db");
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: {} };
const { personalBudget } = require("../src/routes/expenses");

const expenses = [
  { shares: [{ membershipId: 1, amount: 30000 }, { membershipId: 2, amount: 30000 }] },
  { shares: [{ membershipId: 2, amount: 10000 }] },
];

test("without a limit it shows only what the member's shares add up to", () => {
  assert.deepEqual(personalBudget({ id: 2, personalBudget: null }, expenses), { limitAmount: null, spent: 40000 });
});

test("counts only the member's own shares, not what they paid for others", () => {
  assert.equal(personalBudget({ id: 1, personalBudget: 100000 }, expenses).spent, 30000);
});

test("below 80% is ok, from 80% a warning, above 100% over", () => {
  assert.equal(personalBudget({ id: 2, personalBudget: 100000 }, expenses).level, "ok");
  assert.deepEqual(
    personalBudget({ id: 2, personalBudget: 50000 }, expenses),
    { limitAmount: 50000, spent: 40000, percent: 80, level: "warning" },
  );
  assert.equal(personalBudget({ id: 2, personalBudget: 30000 }, expenses).level, "over");
});

test("a member in no expenses has spent nothing", () => {
  assert.equal(personalBudget({ id: 3, personalBudget: 1000 }, expenses).spent, 0);
});
