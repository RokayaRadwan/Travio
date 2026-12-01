const prisma = require("../db");
const { readSession } = require("../lib/session");

// Lets the request through only with a valid session cookie.
// Sets req.user = { id, name, email }.
async function requireAuth(req, res, next) {
  const userId = readSession(req);
  if (!userId) {
    return res.status(401).json({ error: "Please log in" });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true },
  });
  if (!user) {
    return res.status(401).json({ error: "Please log in" });
  }

  req.user = user;
  next();
}

module.exports = requireAuth;
