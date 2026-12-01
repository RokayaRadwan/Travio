// UC-06 View my trips (search, upcoming / past)
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatDate } from "../api";

const todayUtc = () => new Date().toISOString().slice(0, 10);

export default function Home() {
  const [trips, setTrips] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("upcoming");
  const [query, setQuery] = useState("");

  useEffect(() => {
    api("/trips").then((data) => setTrips(data.trips)).catch((err) => setError(err.message));
  }, []);

  if (error) return <main className="page"><p className="alert">{error}</p></main>;
  if (!trips) return <main className="page"><p>Loading your trips…</p></main>;

  const today = todayUtc();
  const q = query.trim().toLowerCase();
  const shown = trips
    .filter((t) => (tab === "upcoming" ? t.endDate.slice(0, 10) >= today : t.endDate.slice(0, 10) < today))
    .filter((t) => !q || t.name.toLowerCase().includes(q) || t.destination.toLowerCase().includes(q));

  return (
    <main className="page">
      <div className="page-head">
        <h1>My trips</h1>
        <Link to="/trips/new" className="button">Create trip</Link>
      </div>

      <div className="toolbar">
        <div className="tabs" role="tablist">
          {["upcoming", "past"].map((name) => (
            <button key={name} role="tab" aria-selected={tab === name} className={tab === name ? "tab active" : "tab"} onClick={() => setTab(name)}>
              {name === "upcoming" ? "Upcoming" : "Past"}
            </button>
          ))}
        </div>
        <input type="search" placeholder="Search by name or destination" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search trips" />
      </div>

      {trips.length === 0 ? (
        <div className="empty">
          <p>You have no trips yet.</p>
          <p>Create one, or open an invite link from a friend to join theirs.</p>
        </div>
      ) : shown.length === 0 ? (
        <p className="empty">No {tab} trips{q ? ` match “${query}”` : ""}.</p>
      ) : (
        <ul className="card-list">
          {shown.map((t) => (
            <li key={t.id}>
              <Link to={`/trips/${t.id}`} className="legacy-card">
                <strong>{t.name}</strong>
                <span>{t.destination}</span>
                <span className="muted">{formatDate(t.startDate)} – {formatDate(t.endDate)} · {t.memberCount} {t.memberCount === 1 ? "member" : "members"}</span>
                {t.role === "organizer" && <span className="badge">Organizer</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
