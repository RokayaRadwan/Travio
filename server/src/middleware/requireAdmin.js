const { isAdmin } = require("../lib/roles");

// Use after requireAuth on admin-only routes (UC-29 to UC-31).
function requireAdmin(req, res, next) {
  if (!isAdmin(req.user)) {
    return res.status(403).json({ error: "Only administrators can do this" });
  }
  next();
}

// Use after requireAuth on trip actions: administrators don't take part in trips.
function rejectAdmin(req, res, next) {
  if (isAdmin(req.user)) {
    return res.status(403).json({ error: "Administrator accounts don't take part in trips" });
  }
  next();
}

module.exports = { requireAdmin, rejectAdmin };
