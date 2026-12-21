// Live updates (FR-30, FR-39): who may connect and listen. Real Socket.IO over a local
// port; src/db.js is swapped for a small in-memory stand-in.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");
const { io: connect } = require("socket.io-client");

const memberships = [
  { tripId: 1, userId: 10, removedAt: null },
  { tripId: 1, userId: 20, removedAt: null },
  { tripId: 1, userId: 30, removedAt: new Date() }, // removed member
];
const users = [10, 20, 30, 40].map((id) => ({ id, suspendedAt: null })).concat({ id: 50, suspendedAt: new Date() });
const dbPath = require.resolve("../src/db");
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: {
    user: { findUnique: async ({ where }) => users.find((u) => u.id === where.id) || null },
    membership: {
      findUnique: async ({ where: { tripId_userId: k } }) =>
        memberships.find((m) => m.tripId === k.tripId && m.userId === k.userId) || null,
    },
  },
};
const { startLive, tellTrip, stopTripUpdates, disconnectUser } = require("../src/live");
const { getSecret, COOKIE_NAME } = require("../src/lib/session");

let server;
let live;
const open = [];
before(async () => {
  server = http.createServer();
  live = startLive(server);
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
});
after(async () => {
  open.forEach((s) => s.disconnect());
  await live.close();
});

function client(userId) {
  const cookie = userId ? `${COOKIE_NAME}=${jwt.sign({ sub: String(userId) }, getSecret())}` : "";
  const socket = connect(`http://127.0.0.1:${server.address().port}`, {
    extraHeaders: { cookie }, reconnection: false, forceNew: true,
  });
  open.push(socket);
  return new Promise((resolve, reject) => {
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", reject);
  });
}
const join = (socket, tripId) => socket.emitWithAck("trip:join", tripId);
// Everything the socket hears, once a round trip shows earlier events have arrived.
function heard(socket) {
  const events = [];
  socket.onAny((event) => events.push(event));
  return async () => { await join(socket, 999); return events; };
}

test("live: no session or a suspended account can't connect", async () => {
  await assert.rejects(client(null), /Please log in/);
  await assert.rejects(client(50), /Please log in/);
});

test("live: only active members may listen to a trip", async () => {
  assert.equal(await join(await client(10), 1), true);
  assert.equal(await join(await client(30), 1), false); // removed
  assert.equal(await join(await client(40), 1), false); // never a member
  assert.equal(await join(await client(10), "x"), false);
});

test("live: an event reaches members with the trip open and nobody else", async () => {
  const member = await client(20);
  const outsider = await client(40);
  await join(member, 1);
  await join(outsider, 1);
  const memberHeard = heard(member);
  const outsiderHeard = heard(outsider);
  tellTrip(1, "activity:added");
  assert.deepEqual(await memberHeard(), ["activity:added"]);
  assert.deepEqual(await outsiderHeard(), []);
});

test("live: a removed member stops getting updates at once", async () => {
  const member = await client(20);
  await join(member, 1);
  const memberHeard = heard(member);
  stopTripUpdates(20, 1);
  tellTrip(1, "vote:cast");
  assert.deepEqual(await memberHeard(), []);
});

test("live: suspending an account closes its connection", async () => {
  const member = await client(20);
  const closed = new Promise((resolve) => member.on("disconnect", resolve));
  disconnectUser(20);
  assert.equal(await closed, "io server disconnect");
});
