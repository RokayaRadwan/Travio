// System administrator (Admin.dc.html): UC-31 Monitor system health and
// UC-29 Manage user accounts (search, suspend, restore). Admins only.
// UC-30 Review abuse reports is not built: reports arrive by email (open question 3).
const express = require("express");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { requireAdmin } = require("../middleware/requireAdmin");
const { parseId } = require("../lib/validate");
const { statusChangeError } = require("../lib/roles");
const { ACTIVE } = require("../lib/members");
const { disconnectUser } = require("../live");

const router = express.Router();
router.use(requireAuth, requireAdmin);

// UC-31: the API answers (or this wouldn't run) and the database is checked with
// a trivial query. Email, maps and weather aren't connected to Travio yet.
router.get("/health", async (req, res) => {
  const started = Date.now();
  let database;
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = { status: "operational", ms: Date.now() - started };
  } catch {
    database = { status: "down" };
  }
  res.json({
    checkedAt: new Date(),
    services: [
      { id: "api", name: "API", status: "operational" },
      { id: "database", name: "Database", ...database },
      { id: "email", name: "Email service", status: "not_connected" },
      { id: "maps", name: "Maps service", status: "not_connected" },
      { id: "weather", name: "Weather service", status: "not_connected" },
    ],
  });
});

const userFields = {
  id: true, name: true, email: true, role: true, createdAt: true, suspendedAt: true,
  _count: { select: { memberships: { where: ACTIVE } } },
};
const publicUser = ({ _count, ...u }) => ({ ...u, tripCount: _count.memberships });

// UC-29: accounts, newest first; ?q= searches name or email (case-insensitive).
router.get("/users", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
  const users = await prisma.user.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {},
    select: userFields,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({ users: users.map(publicUser) });
});

// UC-29: suspend (the account can't log in and is logged out) or restore it.
async function setSuspended(req, res, suspended) {
  const id = parseId(req.params.id);
  const target = id ? await prisma.user.findUnique({ where: { id } }) : null;
  if (!target) return res.status(404).json({ error: "User not found" });

  const reason = statusChangeError(req.user, target);
  if (reason) return res.status(403).json({ error: reason });

  const user = await prisma.user.update({
    where: { id },
    data: { suspendedAt: suspended ? (target.suspendedAt || new Date()) : null },
    select: userFields,
  });
  if (suspended) disconnectUser(id);
  res.json({ user: publicUser(user) });
}

router.post("/users/:id/suspend", (req, res) => setSuspended(req, res, true));
router.post("/users/:id/restore", (req, res) => setSuspended(req, res, false));

module.exports = router;
