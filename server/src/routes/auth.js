// UC-01 Register account, UC-02 Log in, UC-03 Reset forgotten password, UC-04 Log out.
const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { startSession, endSession } = require("../lib/session");
const { validateRegistration, normalizeEmail, newPasswordError, EMAIL_RE } = require("../lib/validate");
const { sendMail } = require("../lib/mail");
const { SUSPENDED_MESSAGE } = require("../lib/roles");

const router = express.Router();
const BCRYPT_ROUNDS = 10;
const RESET_MINUTES = 60;
const publicUser = { id: true, name: true, email: true, role: true };

router.post("/register", async (req, res) => {
  const { data, errors } = validateRegistration(req.body);
  if (errors) return res.status(400).json({ error: "Please fix the highlighted fields", fields: errors });

  const emailTaken = () =>
    res.status(409).json({
      error: "An account with this email already exists",
      fields: { email: "This email is already registered. Log in instead." },
    });

  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) return emailTaken();

  const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
  let user;
  try {
    user = await prisma.user.create({
      data: { name: data.name, email: data.email, passwordHash },
      select: publicUser,
    });
  } catch (err) {
    // Two sign-ups with the same email at the same moment: both pass the
    // check above, and the unique index rejects the second (Prisma P2002).
    if (err.code === "P2002") return emailTaken();
    throw err;
  }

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

  // Checked after the password, so the message doesn't reveal which emails exist.
  if (user.suspendedAt) return res.status(403).json({ error: SUSPENDED_MESSAGE, suspended: true });

  startSession(res, user.id);
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

router.post("/logout", (req, res) => {
  endSession(res);
  res.status(204).end();
});

// ---------- UC-03 Reset forgotten password (FR-06) ----------
// The link's token is random; only its SHA-256 is stored, so the database alone
// can't be used to reset anyone's password. A link works once, for 1 hour, and
// asking again replaces the previous link.
const hashToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");
const resetLink = (token) => `${process.env.CLIENT_URL || "http://localhost:5173"}/reset-password/${token}`;
const LINK_DEAD = "This link has expired or was already used. Ask for a new one.";

// Same answer whether or not the email has an account, so the form doesn't reveal
// which emails exist. Suspended accounts get no link.
router.post("/forgot-password", async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: "Please fix the highlighted fields", fields: { email: "Enter a valid email address" } });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (user && !user.suspendedAt) {
    const token = crypto.randomBytes(32).toString("base64url");
    await prisma.$transaction([
      prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } }),
      prisma.passwordReset.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_MINUTES * 60 * 1000) },
      }),
    ]);
    try {
      await sendMail({
        to: user.email,
        subject: "Reset your Travio password",
        text: `Hi ${user.name},\n\nSomeone asked to reset the password of your Travio account. ` +
          `To choose a new one, open this link within ${RESET_MINUTES} minutes:\n\n${resetLink(token)}\n\n` +
          "If it wasn't you, ignore this email: your password stays the same.",
      });
    } catch (err) {
      console.error("Couldn't send the password reset email:", err.message);
    }
  }
  res.json({ ok: true });
});

// A link that can still be used, with its user, or null.
async function usableReset(token) {
  const reset = token ? await prisma.passwordReset.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } }) : null;
  if (!reset || reset.usedAt || reset.expiresAt <= new Date() || reset.user.suspendedAt) return null;
  return reset;
}

// Lets the page say straight away when a link no longer works.
router.get("/reset-password/:token", async (req, res) => {
  const reset = await usableReset(req.params.token);
  if (!reset) return res.status(410).json({ error: LINK_DEAD });
  res.json({ email: reset.user.email });
});

// Sets the new password, ends every other session and logs this browser in.
router.post("/reset-password/:token", async (req, res) => {
  const weak = newPasswordError(req.body?.password);
  if (weak) return res.status(400).json({ error: "Please fix the highlighted fields", fields: { password: weak } });

  const reset = await usableReset(req.params.token);
  if (!reset) return res.status(410).json({ error: LINK_DEAD });

  const passwordHash = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS);
  // Marking the link used only if it still isn't makes it single-use even when sent twice at once.
  const used = await prisma.$transaction(async (tx) => {
    const { count } = await tx.passwordReset.updateMany({ where: { id: reset.id, usedAt: null }, data: { usedAt: new Date() } });
    if (!count) return false;
    await tx.user.update({ where: { id: reset.userId }, data: { passwordHash, passwordChangedAt: new Date() } });
    return true;
  });
  if (!used) return res.status(410).json({ error: LINK_DEAD });

  startSession(res, reset.userId);
  const { id, name, email, role } = reset.user;
  res.json({ user: { id, name, email, role } });
});

// Lets the client find out who is logged in when the page loads.
router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
