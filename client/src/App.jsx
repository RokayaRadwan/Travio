import { useEffect, useState } from "react";

export default function App() {
  const [trips, setTrips] = useState([]);

  useEffect(() => {
    fetch("/api/trips").then((res) => res.json()).then(setTrips);
  }, []);

  return (
    <main>
      <h1>My trips</h1>
      <ul>
        {trips.map((t) => (
          <li key={t.id}>{t.name} — {t.destination}</li>
        ))}
      </ul>
    </main>
  );
}