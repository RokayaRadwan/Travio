import { Navigate, Route, Routes } from "react-router-dom";
import { RequireAdmin, RequireAuth } from "./auth.jsx";
import { useAuth } from "./authContext";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import Home from "./pages/Home.jsx";
import CreateTrip from "./pages/CreateTrip.jsx";
import Trip from "./pages/Trip.jsx";
import Join from "./pages/Join.jsx";
import Invitations from "./pages/Invitations.jsx";
import Settings from "./pages/Settings.jsx";
import NotFound from "./pages/NotFound.jsx";
import AdminPage from "./pages/admin/AdminPage.jsx";

// "/" is the landing page for visitors, My trips once logged in, and the
// admin area for administrators (who don't take part in trips).
function HomeOrLanding() {
  const { user, loading, ended } = useAuth();
  if (loading) return <p className="page-loading">Loading…</p>;
  if (user?.role === "admin") return <Navigate to="/admin" replace />;
  // A session that ended while My trips was open goes to the login screen, not the landing page.
  if (!user && ended) return <Navigate to="/login" replace />;
  return user ? <Home /> : <Landing />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeOrLanding />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />
      <Route path="/join/:token" element={<Join />} />
      <Route path="/invitations" element={<RequireAuth><Invitations /></RequireAuth>} />
      <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
      <Route path="/trips/new" element={<RequireAuth><CreateTrip /></RequireAuth>} />
      <Route path="/trips/:tripId" element={<RequireAuth><Trip /></RequireAuth>} />
      {/* Jana: /trips/:tripId/itinerary   Rokaya: /trips/:tripId/expenses, /trips/:tripId/budget */}
      <Route path="/admin" element={<RequireAdmin fallback={<NotFound />}><AdminPage /></RequireAdmin>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
