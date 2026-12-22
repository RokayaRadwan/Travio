const prisma = require("../db");
const { readSessionDetails, sessionOutdated, endSession } = require("../lib/session");
const { SUSPENDED_MESSAGE } = require("../lib/roles");

// Lets the request through only with a valid session cookie.
// Sets req.user = { id, name, email, role }.
// A suspended account (UC-29) is logged out on its next request, and so is a
// session started before the password last changed (UC-03, UC-05).
async function requireAuth(req, res, next) {
  const session = readSessionDetails(req);
  if (!session) {
    return res.status(401).json({ error: "Please log in" });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true, suspendedAt: true, passwordChangedAt: true },
  });
  if (!user || sessionOutdated(user, session.startedAt)) {
    endSession(res);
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
