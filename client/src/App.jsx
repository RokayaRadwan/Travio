import { Link, Route, Routes, useNavigate } from "react-router-dom";
import { RequireAuth } from "./auth.jsx";
import { useAuth } from "./authContext";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Home from "./pages/Home.jsx";
import CreateTrip from "./pages/CreateTrip.jsx";
import Trip from "./pages/Trip.jsx";
import Join from "./pages/Join.jsx";

// Old top bar, shown only on pages that haven't been redesigned yet.
function LegacyHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <header className="topbar">
      <Link to="/" className="brand">Travio</Link>
      {user && (
        <div className="topbar-user">
          <span>{user.name}</span>
          <button className="link-button" onClick={handleLogout}>Log out</button>
        </div>
      )}
    </header>
  );
}

const legacy = (page) => <><LegacyHeader />{page}</>;

// "/" is the landing page for visitors and My trips once logged in.
function HomeOrLanding() {
  const { user, loading } = useAuth();
  if (loading) return <p className="page-loading">Loading…</p>;
  return user ? legacy(<Home />) : <Landing />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeOrLanding />} />
      <Route path="/login" element={legacy(<Login />)} />
      <Route path="/register" element={legacy(<Register />)} />
      <Route path="/join/:token" element={legacy(<Join />)} />
      <Route path="/trips/new" element={<RequireAuth>{legacy(<CreateTrip />)}</RequireAuth>} />
      <Route path="/trips/:tripId" element={<RequireAuth>{legacy(<Trip />)}</RequireAuth>} />
      {/* Jana: /trips/:tripId/itinerary   Rokaya: /trips/:tripId/expenses, /trips/:tripId/budget */}
      <Route path="*" element={legacy(<p className="page">Page not found. <Link to="/">Go to my trips</Link></p>)} />
    </Routes>
  );
}
