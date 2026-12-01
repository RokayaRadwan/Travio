import { Route, Routes } from "react-router-dom";
import { RequireAuth } from "./auth.jsx";
import { useAuth } from "./authContext";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Home from "./pages/Home.jsx";
import CreateTrip from "./pages/CreateTrip.jsx";
import Trip from "./pages/Trip.jsx";
import Join from "./pages/Join.jsx";
import NotFound from "./pages/NotFound.jsx";

// "/" is the landing page for visitors and My trips once logged in.
function HomeOrLanding() {
  const { user, loading } = useAuth();
  if (loading) return <p className="page-loading">Loading…</p>;
  return user ? <Home /> : <Landing />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeOrLanding />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/join/:token" element={<Join />} />
      <Route path="/trips/new" element={<RequireAuth><CreateTrip /></RequireAuth>} />
      <Route path="/trips/:tripId" element={<RequireAuth><Trip /></RequireAuth>} />
      {/* Jana: /trips/:tripId/itinerary   Rokaya: /trips/:tripId/expenses, /trips/:tripId/budget */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
