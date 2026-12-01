// Session = a signed JWT in an httpOnly cookie (page scripts can't read it).
const jwt = require("jsonwebtoken");

const COOKIE_NAME = "travio_session";
const SESSION_DAYS = 7;

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production");
  }
  return "travio-dev-only-secret";
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

function startSession(res, userId) {
  const token = jwt.sign({ sub: String(userId) }, getSecret(), { expiresIn: `${SESSION_DAYS}d` });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 });
}

function endSession(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

// Returns the user id from the cookie, or null if missing/invalid/expired.
function readSession(req) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, getSecret());
    const id = Number(payload.sub);
    return Number.isInteger(id) ? id : null;
  } catch {
    return null;
  }
}

module.exports = { startSession, endSession, readSession, getSecret, COOKIE_NAME };
