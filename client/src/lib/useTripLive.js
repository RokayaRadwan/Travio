import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const EVENTS = [
  "activity:added", "activity:updated", "activity:deleted",
  "proposal:created", "proposal:decided", "vote:cast", "document:added",
  "expense:changed", // an expense, receipt, repayment or budget (FR-57)
];
const RETRY_MS = 4000; // back within 10 seconds of the connection returning (NFR-13)

// Live updates for one trip (FR-30, FR-39, FR-57). Calls onChange when another member changes
// something, and after every (re)connection, so nothing changed while offline is missed.
// Returns true while the connection is lost.
export default function useTripLive(tripId, onChange) {
  const [lost, setLost] = useState(false);
  const latest = useRef(onChange);
  useEffect(() => { latest.current = onChange; });

  useEffect(() => {
    const socket = io({ reconnectionDelayMax: RETRY_MS });
    let changeTimer;
    let retryTimer;

    // One action can send two events (an approval also adds an activity): reload once.
    const changed = () => {
      clearTimeout(changeTimer);
      changeTimer = setTimeout(() => latest.current(), 80);
    };

    socket.on("connect", () => {
      socket.emit("trip:join", tripId, (joined) => {
        setLost(false);
        if (joined) changed();
      });
    });
    socket.on("disconnect", (reason) => {
      // The server cut us off (suspended account): the next request explains why.
      if (reason === "io server disconnect") changed();
      else setLost(true);
    });
    socket.on("connect_error", (err) => {
      // Socket.IO retries a lost connection by itself, but not one the server refused.
      if (!socket.active && err.message !== "Please log in") {
        retryTimer = setTimeout(() => socket.connect(), RETRY_MS);
      }
    });
    EVENTS.forEach((event) => socket.on(event, changed));

    // Socket.IO ignores the browser going offline on localhost, so follow it here.
    const goOffline = () => socket.disconnect();
    const goOnline = () => socket.connect();
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);

    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
      clearTimeout(changeTimer);
      clearTimeout(retryTimer);
      socket.off();
      socket.disconnect();
    };
  }, [tripId]);

  return lost;
}
