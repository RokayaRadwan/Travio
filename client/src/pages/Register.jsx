// UC-01 Register account
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../authContext";

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={next} replace />;

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setFields({});
    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page narrow">
      <h1>Create your account</h1>
      <form onSubmit={handleSubmit} className="form" noValidate>
        {error && <p className="alert" role="alert">{error}</p>}
        <label>Name<input value={form.name} onChange={update("name")} autoComplete="name" />
          {fields.name && <span className="field-error">{fields.name}</span>}</label>
        <label>Email<input type="email" value={form.email} onChange={update("email")} autoComplete="email" />
          {fields.email && <span className="field-error">{fields.email}</span>}</label>
        <label>Password<input type="password" value={form.password} onChange={update("password")} autoComplete="new-password" />
          <span className="hint">At least 8 characters</span>
          {fields.password && <span className="field-error">{fields.password}</span>}</label>
        <button type="submit" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
      </form>
      <p>Already have an account? <Link to={`/login?next=${encodeURIComponent(next)}`}>Log in</Link></p>
    </main>
  );
}
