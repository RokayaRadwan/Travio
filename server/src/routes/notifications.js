// UC-07 View notifications (FR-10): the bell's list, newest first, and marking them read.
const express = require("express");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { parseId } = require("../lib/validate");

const router = express.Router();
const SHOWN = 30; // the newest ones; older ones stay in the database

router.use(requireAuth);

router.get("/", async (req, res) => {
  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: SHOWN }),
    prisma.notification.count({ where: { userId: req.user.id, readAt: null } }),
  ]);
  res.json({
    unread,
    notifications: rows.map((n) => ({
      id: n.id, type: n.type, message: n.message, link: n.link, createdAt: n.createdAt, read: n.readAt !== null,
    })),
  });
});

router.post("/read-all", async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user.id, readAt: null }, data: { readAt: new Date() } });
  res.status(204).end();
});

// Someone else's notification answers 404 like a missing one.
router.post("/:id/read", async (req, res) => {
  const id = parseId(req.params.id);
  const { count } = id
    ? await prisma.notification.updateMany({ where: { id, userId: req.user.id }, data: { readAt: new Date() } })
    : { count: 0 };
  if (!count) return res.status(404).json({ error: "Notification not found" });
  res.status(204).end();
});

module.exports = router;
