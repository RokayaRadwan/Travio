// System administrator (Admin.dc.html): UC-31 Monitor system health and
// UC-29 Manage user accounts (search, suspend, restore) and UC-30 Review abuse
// reports (made by trip members, FR-19). Admins only.
const express = require("express");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { requireAdmin } = require("../middleware/requireAdmin");
const { parseId } = require("../lib/validate");
const { statusChangeError } = require("../lib/roles");
const { ACTIVE } = require("../lib/members");
const { disconnectUser } = require("../live");
const { notify } = require("../lib/notify");
const { checkMail } = require("../lib/mail");
const { checkPlaces } = require("../lib/places");

const router = express.Router();
router.use(requireAuth, requireAdmin);

// UC-31: the API answers (or this wouldn't run), the database is checked with a
// trivial query, the email service by logging in to the SMTP server (when SMTP_URL
// is set), and the place search and map service (OpenStreetMap) by its status page.
// Travio uses no weather service.
router.get("/health", async (req, res) => {
  const started = Date.now();
  let database;
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = { status: "operational", ms: Date.now() - started };
  } catch {
    database = { status: "down" };
  }
  const [email, places] = await Promise.all([checkMail(), checkPlaces()]);
  res.json({
    checkedAt: new Date(),
    services: [
      { id: "api", name: "API", status: "operational" },
      { id: "database", name: "Database", ...database },
      { id: "email", name: "Email service", ...email },
      { id: "places", name: "Maps and place search", ...places },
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

// ---------- UC-30 Review abuse reports ----------
const who = { select: { id: true, name: true, email: true, suspendedAt: true, role: true } };
const publicReport = (r) => ({
  id: r.id, reason: r.reason, details: r.details, status: r.status, createdAt: r.createdAt, resolvedAt: r.resolvedAt,
  reporter: { id: r.reporter.id, name: r.reporter.name, email: r.reporter.email },
  reported: { id: r.reportedUser.id, name: r.reportedUser.name, email: r.reportedUser.email, suspended: Boolean(r.reportedUser.suspendedAt) },
  trip: r.trip ? { id: r.trip.id, name: r.trip.name } : null,
  resolvedBy: r.resolvedBy?.name ?? null,
});

// Open reports, oldest first (the longest waiting); ?status=closed for the decided ones, newest first.
router.get("/reports", async (req, res) => {
  const closed = req.query.status === "closed";
  const reports = await prisma.report.findMany({
    where: closed ? { status: { not: "open" } } : { status: "open" },
    include: { reporter: who, reportedUser: who, trip: { select: { id: true, name: true } }, resolvedBy: { select: { name: true } } },
    orderBy: { createdAt: closed ? "desc" : "asc" },
    take: 100,
  });
  const open = closed ? await prisma.report.count({ where: { status: "open" } }) : reports.length;
  res.json({ reports: reports.map(publicReport), open });
});

// Body: { action: "suspend" | "dismiss" }. Suspending also closes the other open reports
// about the same account. The reporter is told what was decided (FR-10).
router.post("/reports/:id/resolve", async (req, res) => {
  const id = parseId(req.params.id);
  const report = id ? await prisma.report.findUnique({ where: { id }, include: { reportedUser: true } }) : null;
  if (!report) return res.status(404).json({ error: "Report not found" });
  if (report.status !== "open") return res.status(409).json({ error: "This report was already reviewed" });
  const action = req.body?.action;
  if (action !== "suspend" && action !== "dismiss") return res.status(400).json({ error: "Choose Suspend account or Dismiss" });

  if (action === "suspend") {
    const reason = statusChangeError(req.user, report.reportedUser);
    if (reason) return res.status(403).json({ error: reason });
  }

  const closing = action === "suspend"
    ? await prisma.report.findMany({ where: { reportedUserId: report.reportedUserId, status: "open" } })
    : [report];
  const now = new Date();
  await prisma.$transaction([
    ...(action === "suspend"
      ? [prisma.user.update({ where: { id: report.reportedUserId }, data: { suspendedAt: report.reportedUser.suspendedAt || now } })]
      : []),
    prisma.report.updateMany({
      where: { id: { in: closing.map((r) => r.id) }, status: "open" },
      data: { status: action === "suspend" ? "actioned" : "dismissed", resolvedById: req.user.id, resolvedAt: now },
    }),
  ]);
  if (action === "suspend") disconnectUser(report.reportedUserId);

  for (const r of closing) {
    await notify([r.reporterId], {
      type: "report_reviewed",
      message: action === "suspend"
        ? `We reviewed your report about ${report.reportedUser.name} and suspended their account. Thank you for telling us.`
        : `We reviewed your report about ${report.reportedUser.name} and took no action this time. Thank you for telling us.`,
    });
  }
  res.json({ closed: closing.length });
});

module.exports = router;
