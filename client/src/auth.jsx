import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { api, SESSION_ENDED } from "./api";
import { AuthContext, useAuth } from "./authContext";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Why the person was logged out without asking: "expired" or "suspended" (NFR-09).
  // The login page shows it; logging in again clears it.
  const [ended, setEnded] = useState(null);
  const loggedIn = useRef(false);
  useEffect(() => { loggedIn.current = Boolean(user); }, [user]);

  useEffect(() => {
    // Any request can find the session over (see api.js). A visitor who was never
    // logged in gets a 401 from /auth/me too: that isn't a session ending.
    function sessionEnded(e) {
      if (!e.detail.suspended && !loggedIn.current) return;
      setEnded(e.detail.suspended ? "suspended" : "expired");
      setUser(null);
    }
    window.addEventListener(SESSION_ENDED, sessionEnded);

    api("/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));

    return () => window.removeEventListener(SESSION_ENDED, sessionEnded);
  }, []);

  function loggedInAs(next) {
    setEnded(null);
    setUser(next);
    return next;
  }

  async function login(email, password) {
    const data = await api("/auth/login", { method: "POST", body: { email, password } });
    return loggedInAs(data.user);
  }

  async function register(name, email, password) {
    const data = await api("/auth/register", { method: "POST", body: { name, email, password } });
    return loggedInAs(data.user);
  }

  async function logout() {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, ended, login, register, logout, updateUser: setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// Wrap pages that need a logged-in user. Sends visitors to /login and back afterwards.
// Admin accounts don't take part in trips, so they go to the admin area instead.
export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="page-loading">Loading…</p>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (user.role === "admin") return <Navigate to="/admin" replace />;
  return children;
}

// Wrap admin pages. Visitors log in first; anyone else sees "page not found",
// so the admin area isn't advertised.
export function RequireAdmin({ children, fallback }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="page-loading">Loading…</p>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (user.role !== "admin") return fallback;
  return children;
}
