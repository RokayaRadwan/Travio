import { useEffect, useState } from "react";
import Itinerary from "./Itinerary";

// Simple trip list. Fouad's Home page (UC-06) will replace this list;
// clicking a trip opens Jana's itinerary page.
export default function App() {
  const [trips, setTrips] = useState([]);
  const [openTripId, setOpenTripId] = useState(null);

  useEffect(() => {
    fetch("/api/trips").then((res) => res.json()).then(setTrips);
  }, []);

  if (openTripId) {
    return <Itinerary tripId={openTripId} onBack={() => setOpenTripId(null)} />;
  }

  return (
    <main className="itin">
      <h1>My trips</h1>
      <ul className="itin-list">
        {trips.map((t) => (
          <li key={t.id}>
            <button onClick={() => setOpenTripId(t.id)}>
              {t.name} — {t.destination}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}