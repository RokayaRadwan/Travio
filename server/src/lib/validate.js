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

// "valid" | "used" | "expired" for an Invitation row.
function invitationStatus(invitation, now = new Date()) {
  if (invitation.usedAt) return "used";
  if (invitation.expiresAt <= now) return "expired";
  return "valid";
}

module.exports = {
  normalizeEmail,
  parseDate,
  validateRegistration,
  validateTrip,
  invitationStatus,
  EMAIL_RE,
};
