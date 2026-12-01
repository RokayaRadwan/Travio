// UC-01 Register account, UC-02 Log in, UC-04 Log out.
const express = require("express");
const bcrypt = require("bcryptjs");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { startSession, endSession } = require("../lib/session");
const { validateRegistration, normalizeEmail } = require("../lib/validate");

const router = express.Router();
const BCRYPT_ROUNDS = 10;
const publicUser = { id: true, name: true, email: true };

router.post("/register", async (req, res) => {
  const { data, errors } = validateRegistration(req.body);
  if (errors) return res.status(400).json({ error: "Please fix the highlighted fields", fields: errors });

  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) {
    return res.status(409).json({
      error: "An account with this email already exists",
      fields: { email: "This email is already registered. Log in instead." },
    });
  }

  const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    data: { name: data.name, email: data.email, passwordHash },
    select: publicUser,
  });

  startSession(res, user.id);
  res.status(201).json({ user });
});

router.post("/login", async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) {
    // Same message either way, so the form doesn't reveal which emails exist.
    return res.status(401).json({ error: "Email or password is incorrect" });
  }

  startSession(res, user.id);
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
});

router.post("/logout", (req, res) => {
  endSession(res);
  res.status(204).end();
});

// Lets the client find out who is logged in when the page loads.
router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
