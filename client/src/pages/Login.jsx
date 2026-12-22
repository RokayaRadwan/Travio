// UC-02 Log in
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../authContext";
import AuthLayout from "../components/AuthLayout.jsx";
import { Button } from "../components/Button.jsx";
import Field from "../components/Field.jsx";
import useInviteTrip from "../lib/useInviteTrip";
import homeFor from "../lib/homeFor";
import useTitle from "../lib/useTitle";

export default function Login() {
  useTitle("Log in");
  const { user, ended, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/";
  const joiningTrip = useInviteTrip(next);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user, next)} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const me = await login(email, password);
      navigate(homeFor(me, next), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout mode="login" next={next} chip={joiningTrip && `You're joining “${joiningTrip}”`} title="Welcome back" subtitle="Good to see you. Where to next?">
      <form onSubmit={handleSubmit} className="auth__form">
        <Field id="email" label="Email" type="email" placeholder="you@example.com" value={email}
          onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        <Field id="password" label="Password" type="password" value={password}
          onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password"
          aside={<Link to="/forgot-password" className="auth__forgot">Forgot password?</Link>} />
        {!error && ended === "suspended" && (
          <p className="alert" role="alert">This account is suspended. Contact the Travio team if you think this is a mistake.</p>
        )}
        {!error && ended === "expired" && (
          <p className="alert" role="alert">Your session has ended. Please log in again.</p>
        )}
        {error && <p className="alert" role="alert">{error}</p>}
        <Button type="submit" size="lg" block disabled={busy}>{busy ? "Logging in…" : "Log in"}</Button>
      </form>
    </AuthLayout>
  );
}
