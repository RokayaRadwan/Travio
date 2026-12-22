// UC-05 Manage profile and settings (FR-08): change your name, email and password.
const express = require("express");
const bcrypt = require("bcryptjs");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { startSession } = require("../lib/session");
const { validateProfile, newPasswordError } = require("../lib/validate");

const router = express.Router();
const BCRYPT_ROUNDS = 10;
const publicUser = { id: true, name: true, email: true, role: true };

router.use(requireAuth);

const passwordMatches = async (userId, password) => {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  return typeof password === "string" && Boolean(password) && bcrypt.compare(password, user.passwordHash);
};

// Name and email. Changing the email needs the current password, because the email
// is what logs in and what a "forgot password" link is sent to.
router.put("/profile", async (req, res) => {
  const { data, errors } = validateProfile(req.body);
  if (errors) return res.status(400).json({ error: "Please fix the highlighted fields", fields: errors });

  const emailChanged = data.email !== req.user.email;
  if (emailChanged && !(await passwordMatches(req.user.id, req.body?.currentPassword))) {
    return res.status(400).json({
      error: "Please fix the highlighted fields",
      fields: { currentPassword: "Enter your current password to change your email" },
    });
  }

  const emailTaken = () =>
    res.status(409).json({ error: "Please fix the highlighted fields", fields: { email: "This email is already registered" } });
  if (emailChanged && (await prisma.user.findUnique({ where: { email: data.email } }))) return emailTaken();

  let user;
  try {
    user = await prisma.user.update({ where: { id: req.user.id }, data, select: publicUser });
  } catch (err) {
    if (err.code === "P2002") return emailTaken(); // taken at the same moment
    throw err;
  }
  res.json({ user });
});

// A new password. Every other session of the account ends; this one carries on.
router.put("/password", async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const fields = {};
  if (!(await passwordMatches(req.user.id, currentPassword))) fields.currentPassword = "Current password is incorrect";
  const weak = newPasswordError(newPassword);
  if (weak) fields.newPassword = weak;
  if (Object.keys(fields).length) return res.status(400).json({ error: "Please fix the highlighted fields", fields });

  await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS), passwordChangedAt: new Date() },
  });
  startSession(res, req.user.id);
  res.json({ ok: true });
});

module.exports = router;
