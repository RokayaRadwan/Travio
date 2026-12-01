import { Link, Route, Routes, useNavigate } from "react-router-dom";
import { RequireAuth } from "./auth.jsx";
import { useAuth } from "./authContext";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Home from "./pages/Home.jsx";
import CreateTrip from "./pages/CreateTrip.jsx";
import Trip from "./pages/Trip.jsx";
import Join from "./pages/Join.jsx";

function Header() {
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

export default function App() {
  return (
    <>
      <Header />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/join/:token" element={<Join />} />
        <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
        <Route path="/trips/new" element={<RequireAuth><CreateTrip /></RequireAuth>} />
        <Route path="/trips/:tripId" element={<RequireAuth><Trip /></RequireAuth>} />
        {/* Jana: /trips/:tripId/itinerary   Rokaya: /trips/:tripId/expenses, /trips/:tripId/budget */}
        <Route path="*" element={<p className="page">Page not found. <Link to="/">Go to my trips</Link></p>} />
      </Routes>
    </>
  );
}
