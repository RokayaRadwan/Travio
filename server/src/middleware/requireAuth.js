const prisma = require("../db");
const { readSession, endSession } = require("../lib/session");
const { SUSPENDED_MESSAGE } = require("../lib/roles");

// Lets the request through only with a valid session cookie.
// Sets req.user = { id, name, email, role }.
// A suspended account (UC-29) is logged out on its next request.
async function requireAuth(req, res, next) {
  const userId = readSession(req);
  if (!userId) {
    return res.status(401).json({ error: "Please log in" });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true, suspendedAt: true },
  });
  if (!user) {
    return res.status(401).json({ error: "Please log in" });
  }
  if (user.suspendedAt) {
    endSession(res);
    return res.status(401).json({ error: SUSPENDED_MESSAGE, suspended: true });
  }

  req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
}

module.exports = requireAuth;
