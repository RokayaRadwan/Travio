// Live updates (FR-30, FR-39, FR-57, NFR-10): one Socket.IO room per trip.
// After a route saves a change it calls tellTrip(). Every member with the trip open
// gets the event and loads the new data through the normal API, so the access rules
// stay in one place and an event never carries trip data.
const { Server } = require("socket.io");
const cookieParser = require("cookie-parser");
const prisma = require("./db");
const { readSessionDetails, sessionOutdated } = require("./lib/session");
const { parseId } = require("./lib/validate");
const { isActive } = require("./lib/members");

let io = null; // stays null in unit tests, where the functions below do nothing

const tripRoom = (tripId) => `trip:${tripId}`;
const userRoom = (userId) => `user:${userId}`;

function startLive(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_URL || "http://localhost:5173", credentials: true },
  });
  io.engine.use(cookieParser());

  // Same session cookie as the API. Not logged in or suspended: no connection.
  io.use(async (socket, next) => {
    try {
      const session = readSessionDetails(socket.request);
      const user = session ? await prisma.user.findUnique({ where: { id: session.userId } }) : null;
      if (!user || user.suspendedAt || sessionOutdated(user, session.startedAt)) return next(new Error("Please log in"));
      socket.data.userId = user.id;
      next();
    } catch (err) {
      console.error(err);
      next(new Error("Something went wrong"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(userRoom(socket.data.userId));

    // Only active members of the trip may listen. Answers true or false.
    socket.on("trip:join", async (id, answer) => {
      let allowed = false;
      try {
        const tripId = parseId(id);
        const membership = tripId
          ? await prisma.membership.findUnique({ where: { tripId_userId: { tripId, userId: socket.data.userId } } })
          : null;
        allowed = isActive(membership);
        if (allowed) await socket.join(tripRoom(tripId));
      } catch (err) {
        console.error(err);
      }
      if (typeof answer === "function") answer(allowed);
    });
  });

  return io;
}

// event: "activity:added" | "activity:updated" | "activity:deleted" |
//        "proposal:created" | "proposal:decided" | "vote:cast" | "document:added" |
//        "expense:changed" (an expense, receipt, repayment or budget changed: FR-57)
function tellTrip(tripId, event) {
  io?.to(tripRoom(tripId)).emit(event, { tripId });
}

// UC-07: something for this user only (a new notification). Every tab they have open gets it.
function tellUser(userId, event) {
  io?.to(userRoom(userId)).emit(event);
}

// UC-12: someone removed from the trip stops getting its updates straight away.
function stopTripUpdates(userId, tripId) {
  io?.in(userRoom(userId)).socketsLeave(tripRoom(tripId));
}

// UC-29: a suspended account is cut off.
function disconnectUser(userId) {
  io?.in(userRoom(userId)).disconnectSockets(true);
}

module.exports = { startLive, tellTrip, tellUser, stopTripUpdates, disconnectUser };
