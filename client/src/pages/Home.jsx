// UC-06 View my trips (MyTrips.dc.html): upcoming / past / organized by me, search.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../authContext";
import { Avatar } from "../components/Avatar.jsx";
import { ButtonLink } from "../components/Button.jsx";
import Icon from "../components/Icon.jsx";
import Logo from "../components/Logo.jsx";
import Tabs from "../components/Tabs.jsx";
import TicketCard from "../components/TicketCard.jsx";
import { cityCode, firstName, formatRange, greeting, relativeToTrip, todayIso } from "../lib/format";
import useTitle from "../lib/useTitle";
import "./Home.css";

// Only "My trips" has a backend so far; the rest show as "Soon".
// Balances across trips is not part of the final version: each trip's
// balances are on its Expenses tab (UC-25).
const SOON = [
  { label: "Invitations", icon: "mail" },
  { label: "Settings", icon: "settings" },
];

function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <aside className="home-side">
      <div className="home-side__logo"><Logo size={32} /></div>
      <nav className="home-side__nav" aria-label="Main">
        <Link to="/" className="home-side__link home-side__link--active" aria-current="page">
          <Icon name="plane" />My trips
        </Link>
        {SOON.map((item) => (
          <span key={item.label} className="home-side__link home-side__link--soon" aria-disabled="true">
            <Icon name={item.icon} />{item.label}<span className="home-side__soon">Soon</span>
          </span>
        ))}
      </nav>
      <div className="home-side__user">
        <Avatar name={user.name} size={38} label={false} />
        <div className="home-side__who">
          <div className="home-side__name">{user.name}</div>
          <div className="home-side__email">{user.email}</div>
        </div>
        <button type="button" className="home-side__logout" onClick={handleLogout} aria-label="Log out">
          <Icon name="logout" size={18} />
        </button>
      </div>
    </aside>
  );
}

function NewTripCard({ big }) {
  return (
    <Link to="/trips/new" className={`home-new${big ? " home-new--big" : ""}`}>
      <span className="home-new__icon"><Icon name="plus" size={26} strokeWidth={2} /></span>
      <span className="home-new__title">Plan a new trip</span>
      <span className="home-new__text">
        {big ? "No trips yet. Start one and invite your friends." : "Pick a destination and dates. You can invite people later."}
      </span>
    </Link>
  );
}

export default function Home() {
  useTitle("My trips");
  const { user } = useAuth();
  const [trips, setTrips] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("upcoming");
  const [query, setQuery] = useState("");

  useEffect(() => {
    api("/trips").then((data) => setTrips(data.trips)).catch((err) => setError(err.message));
  }, []);

  const today = todayIso();
  const isUpcoming = (t) => t.endDate.slice(0, 10) >= today;
  const groups = trips && {
    upcoming: trips.filter(isUpcoming),
    past: trips.filter((t) => !isUpcoming(t)).reverse(), // most recent first
    organizer: trips.filter((t) => t.role === "organizer"),
  };
  const q = query.trim().toLowerCase();
  const shown = groups?.[tab].filter((t) => !q || t.name.toLowerCase().includes(q) || t.destination.toLowerCase().includes(q));
  const tabNames = { upcoming: "upcoming", past: "past", organizer: "organized" };

  return (
    <div className="home">
      <Sidebar />

      <main className="home-main">
        <div className="home-main__head">
          <div>
            <div className="home-main__hello">{greeting()}, {firstName(user.name)}</div>
            <h1 className="home-main__title">My trips</h1>
          </div>
          <div className="home-main__actions">
            {trips && trips.length > 0 && (
              <label className="home-search">
                <Icon name="search" size={18} strokeWidth={2} />
                <span className="sr-only">Search trips</span>
                <input type="search" placeholder="Search trips or destinations" value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
            )}
            {/* The notifications bell (UC-07) is Later, so it isn't shown yet. */}
            <ButtonLink to="/trips/new"><Icon name="plus" size={18} strokeWidth={2} />New trip</ButtonLink>
          </div>
        </div>

        {error && <p className="alert home-main__alert" role="alert">{error}</p>}
        {!trips && !error && <p className="page-loading">Loading your trips…</p>}

        {trips && trips.length === 0 && (
          <div className="home-grid home-grid--empty"><NewTripCard big /></div>
        )}

        {trips && trips.length > 0 && (
          <>
            <div className="home-toolbar">
              <div className="tabs--outlined">
                <Tabs
                  label="Filter trips"
                  idPrefix="trips"
                  active={tab}
                  onChange={setTab}
                  tabs={[
                    { id: "upcoming", label: "Upcoming", count: groups.upcoming.length },
                    { id: "past", label: "Past", count: groups.past.length },
                    { id: "organizer", label: "I organize", count: groups.organizer.length },
                  ]}
                />
              </div>
            </div>

            <section id="trips-panel" role="tabpanel" aria-labelledby={`trips-${tab}`}>
              {shown.length === 0 && (
                <p className="home-none">No {tabNames[tab]} trips{q ? ` match “${query.trim()}”` : " yet"}.</p>
              )}
              <div className="home-grid">
                {shown.map((t) => {
                  const when = relativeToTrip(t.startDate, t.endDate);
                  return (
                    <TicketCard
                      key={t.id}
                      to={`/trips/${t.id}`}
                      tripId={t.id}
                      code={cityCode(t.destination)}
                      role={t.role}
                      title={t.name}
                      dates={`${formatRange(t.startDate, t.endDate)}${when ? ` · ${when}` : ""}`}
                      members={t.memberCount}
                      budget={t.budget}
                    />
                  );
                })}
                <NewTripCard />
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
