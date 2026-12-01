// UC-01 Register account
import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../authContext";
import AuthLayout from "../components/AuthLayout.jsx";
import { Button } from "../components/Button.jsx";
import Field from "../components/Field.jsx";
import useInviteTrip from "../lib/useInviteTrip";
import homeFor from "../lib/homeFor";
import useTitle from "../lib/useTitle";

export default function Register() {
  useTitle("Create your account");
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/";
  const joiningTrip = useInviteTrip(next);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user, next)} replace />;

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setFields({});
    setBusy(true);
    try {
      const me = await register(form.name, form.email, form.password);
      navigate(homeFor(me, next), { replace: true });
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout mode="register" next={next} chip={joiningTrip && `You're joining “${joiningTrip}”`} title="Create your account" subtitle="Plan trips and split costs with your group.">
      <form onSubmit={handleSubmit} className="auth__form" noValidate>
        <Field id="name" label="Full name" placeholder="e.g. Nour Kamal" value={form.name} onChange={update("name")} autoComplete="name" error={fields.name} />
        <Field id="email" label="Email" type="email" placeholder="you@example.com" value={form.email}
          onChange={update("email")} autoComplete="email" error={fields.email} />
        <Field id="password" label="Password" type="password" value={form.password} onChange={update("password")}
          autoComplete="new-password" hint="At least 8 characters" error={fields.password} />
        {error && <p className="alert" role="alert">{error}</p>}
        <Button type="submit" size="lg" block disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
      </form>
    </AuthLayout>
  );
}
