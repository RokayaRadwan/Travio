// Account roles (UC-29 to UC-31). Pure rules, unit-tested in test/roles.test.js.
//   "user"  — everyone who registers; plans and joins trips.
//   "admin" — system administrator; uses the admin area only and doesn't take
//             part in trips (use case register). Made with the seed or
//             `npm run make-admin -- <email>`, never from the app.

const ROLES = { USER: "user", ADMIN: "admin" };

const isAdmin = (user) => user?.role === ROLES.ADMIN;

const SUSPENDED_MESSAGE = "This account is suspended. Contact the Travio team if you think this is a mistake.";

// Can `actor` suspend or restore `target`? Returns null if yes, else the reason.
function statusChangeError(actor, target) {
  if (!isAdmin(actor)) return "Only administrators can do this";
  if (actor.id === target.id) return "You can't suspend or restore your own account";
  if (isAdmin(target)) return "Administrator accounts can't be suspended here";
  return null;
}

module.exports = { ROLES, isAdmin, statusChangeError, SUSPENDED_MESSAGE };
