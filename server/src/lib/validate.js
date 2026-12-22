// Pure input checks (no database), unit-tested in test/validate.test.js.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const MAX_TEXT = 200;

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeEmail(value) {
  return clean(value).toLowerCase();
}

// Accepts "YYYY-MM-DD" (or any ISO date). Returns a Date or null.
function parseDate(value) {
  if (typeof value !== "string" || !value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Returns { data } on success or { errors: { field: message } }.
function validateRegistration(body = {}) {
  const name = clean(body.name);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const errors = {};

  if (!name) errors.name = "Enter your name";
  else if (name.length > MAX_TEXT) errors.name = "Name is too long";
  if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email address";
  if (password.length < MIN_PASSWORD) errors.password = `Password must be at least ${MIN_PASSWORD} characters`;

  return Object.keys(errors).length ? { errors } : { data: { name, email, password } };
}

function validateTrip(body = {}) {
  const name = clean(body.name);
  const destination = clean(body.destination);
  const description = clean(body.description) || null;
  const startDate = parseDate(body.startDate);
  const endDate = parseDate(body.endDate);
  const errors = {};

  if (!name) errors.name = "Enter a trip name";
  else if (name.length > MAX_TEXT) errors.name = "Trip name is too long";
  if (!destination) errors.destination = "Enter a destination";
  else if (destination.length > MAX_TEXT) errors.destination = "Destination is too long";
  if (description && description.length > 2000) errors.description = "Description is too long";
  if (!startDate) errors.startDate = "Enter a valid start date";
  if (!endDate) errors.endDate = "Enter a valid end date";
  if (startDate && endDate && endDate < startDate) errors.endDate = "End date must be on or after the start date";

  return Object.keys(errors).length
    ? { errors }
    : { data: { name, destination, description, startDate, endDate } };
}

// UC-05: the profile form. Returns { data: { name, email } } or { errors }.
function validateProfile(body = {}) {
  const name = clean(body.name);
  const email = normalizeEmail(body.email);
  const errors = {};
  if (!name) errors.name = "Enter your name";
  else if (name.length > MAX_TEXT) errors.name = "Name is too long";
  if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email address";
  return Object.keys(errors).length ? { errors } : { data: { name, email } };
}

// A new password (UC-03, UC-05). Returns an error message or null.
function newPasswordError(password) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD) {
    return `Password must be at least ${MIN_PASSWORD} characters`;
  }
  return null;
}

// UC-30: an abuse report. Returns { data: { reason, details } } or { errors }.
const REPORT_REASONS = ["harassment", "spam", "inappropriate", "other"];
function validateReport(body = {}) {
  const reason = body.reason;
  const details = clean(body.details) || null;
  const errors = {};
  if (!REPORT_REASONS.includes(reason)) errors.reason = "Choose a reason";
  if (reason === "other" && !details) errors.details = "Say what happened";
  if (details && details.length > 1000) errors.details = "Keep it under 1000 characters";
  return Object.keys(errors).length ? { errors } : { data: { reason, details } };
}

// "valid" | "used" | "declined" | "expired" for an Invitation row.
function invitationStatus(invitation, now = new Date()) {
  if (invitation.usedAt) return "used";
  if (invitation.declinedAt) return "declined";
  if (invitation.expiresAt <= now) return "expired";
  return "valid";
}

// Largest id the database's Int column can hold. Bigger values would make
// Prisma throw (a 500), so they are treated as "not found" instead.
const MAX_ID = 2147483647;

// Parses a route id like "12". Returns a positive Int or null.
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= MAX_ID ? id : null;
}

module.exports = {
  normalizeEmail,
  parseDate,
  parseId,
  validateRegistration,
  validateTrip,
  validateProfile,
  newPasswordError,
  validateReport,
  REPORT_REASONS,
  invitationStatus,
  EMAIL_RE,
};
