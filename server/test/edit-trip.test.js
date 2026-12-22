// Editing a trip (UC-11, FR-16): shortening the dates warns about the activities and
// open proposals on the removed days, and deletes them only once confirmed.
// No database: a small in-memory stand-in replaces src/db.js.
const test = require("node:test");
const assert = require("node:assert/strict");

const TRIP = 1;
const ORGANIZER = 10;
const PARTICIPANT = 20;

// Trip 1–4 March; activities on the 1st and 4th, proposals on the 2nd and 4th.
function fakeDb() {
  const trip = { id: TRIP, name: "Luxor", destination: "Luxor, Egypt", description: null,
    startDate: new Date("2027-03-01"), endDate: new Date("2027-03-04") };
  const activities = [
    { id: 1, tripId: TRIP, name: "Karnak", day: "2027-03-01", startTime: "09:00" },
    { id: 2, tripId: TRIP, name: "Balloon ride", day: "2027-03-04", startTime: "05:30" },
  ];
  const proposals = [
    { id: 1, tripId: TRIP, name: "Felucca", day: "2027-03-02", startTime: "17:00", status: "open" },
    { id: 2, tripId: TRIP, name: "Souk", day: "2027-03-04", startTime: "18:00", status: "open" },
    { id: 3, tripId: TRIP, name: "Museum", day: "2027-03-04", startTime: "10:00", status: "rejected_by_vote" },
  ];
  const memberships = [
    { id: 1, tripId: TRIP, userId: ORGANIZER, role: "organizer", removedAt: null },
    { id: 2, tripId: TRIP, userId: PARTICIPANT, role: "participant", removedAt: null },
  ];

  // Just enough of Prisma's where clause: tripId, status and { OR: [{ day: { lt } }, { day: { gt } }] }.
  const matches = (row, where) =>
    row.tripId === where.tripId &&
    (!where.status || row.status === where.status) &&
    (!where.OR || where.OR.some(({ day }) => (day.lt ? row.day < day.lt : row.day > day.gt)));
  const table = (rows) => ({
    rows,
    findMany: async ({ where }) => rows.filter((r) => matches(r, where)),
    deleteMany: async ({ where }) => {
      const keep = rows.filter((r) => !matches(r, where));
      rows.splice(0, rows.length, ...keep);
    },
  });

  const db = {
    tripRow: trip,
    trip: { update: async ({ data }) => Object.assign(trip, data) },
    activity: table(activities),
    proposal: table(proposals),
    user: { findUnique: async ({ where }) => ({ id: where.id, name: "Test", email: "t@travio.test", role: "user", suspendedAt: null }) },
    membership: {
      findUnique: async ({ where }) =>
        memberships.find((m) => m.tripId === where.tripId_userId.tripId && m.userId === where.tripId_userId.userId) ?? null,
    },
  };
  db.$transaction = (run) => run(db);
  return db;
}

// Starts the real Express app on the stand-in database and sends one PUT.
async function editTrip(db, body, asUserId = ORGANIZER) {
  const dbPath = require.resolve("../src/db");
  const srcDir = require("node:path").dirname(dbPath);
  for (const file of Object.keys(require.cache)) if (file.startsWith(srcDir)) delete require.cache[file];
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: db };

  const jwt = require("jsonwebtoken");
  const { getSecret, COOKIE_NAME } = require("../src/lib/session");
  const token = jwt.sign({ sub: String(asUserId) }, getSecret());
  const server = require("../src/app").listen(0);
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api/trips/${TRIP}`, {
      method: "PUT",
      headers: { cookie: `${COOKIE_NAME}=${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Luxor", destination: "Luxor, Egypt", ...body }),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

const names = (list) => list.map((x) => x.name);

test("edit trip: shortening onto days with plans is refused, listing them, and nothing changes", async () => {
  const db = fakeDb();
  const res = await editTrip(db, { startDate: "2027-03-02", endDate: "2027-03-03" });
  assert.equal(res.status, 409);
  assert.equal(res.body.error, "Some plans are on days you're removing");
  assert.deepEqual(names(res.body.outside.activities), ["Karnak", "Balloon ride"]);
  assert.deepEqual(names(res.body.outside.proposals), ["Souk"]); // decided proposals aren't listed
  assert.equal(db.activity.rows.length, 2);
  assert.equal(db.proposal.rows.length, 3);
  assert.equal(db.tripRow.startDate.toISOString().slice(0, 10), "2027-03-01");
});

test("edit trip: once confirmed, the plans on removed days are deleted with the change", async () => {
  const db = fakeDb();
  const res = await editTrip(db, { startDate: "2027-03-01", endDate: "2027-03-03", deleteOutside: true });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.deleted, { activities: 1, proposals: 1 });
  assert.deepEqual(names(db.activity.rows), ["Karnak"]);
  assert.deepEqual(names(db.proposal.rows), ["Felucca", "Museum"]); // the decided one stays as history
  assert.equal(db.tripRow.endDate.toISOString().slice(0, 10), "2027-03-03");
});

test("edit trip: dates that keep every planned day save straight away", async () => {
  const db = fakeDb();
  const res = await editTrip(db, { startDate: "2027-02-28", endDate: "2027-03-04" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.deleted, { activities: 0, proposals: 0 });
  assert.equal(db.activity.rows.length, 2);
});

test("edit trip: participants can't edit, even with deleteOutside", async () => {
  const db = fakeDb();
  const res = await editTrip(db, { startDate: "2027-03-02", endDate: "2027-03-03", deleteOutside: true }, PARTICIPANT);
  assert.equal(res.status, 403);
  assert.equal(db.activity.rows.length, 2);
});
