// UC-03 Reset forgotten password, step 1: ask for a link by email (FR-06).
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import AuthLayout from "../components/AuthLayout.jsx";
import { Button } from "../components/Button.jsx";
import Field from "../components/Field.jsx";
import useTitle from "../lib/useTitle";

export default function ForgotPassword() {
  useTitle("Forgot password");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/auth/forgot-password", { method: "POST", body: { email } });
      setSentTo(email.trim().toLowerCase());
    } catch (err) {
      setError(err.fields?.email || err.message);
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <AuthLayout mode="reset" title="Check your email" subtitle={`If ${sentTo} has a Travio account, we've sent it a link to choose a new password. It works for 1 hour.`}>
        <p className="auth__aside-text">No email? Check your spam folder, or <button type="button" className="link-button" onClick={() => setSentTo("")}>try again</button>.</p>
        <p className="auth__aside-text"><Link to="/login">Back to log in</Link></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout mode="reset" title="Forgot your password?" subtitle="Enter your account's email and we'll send you a link to choose a new one.">
      <form onSubmit={handleSubmit} className="auth__form" noValidate>
        <Field id="email" label="Email" type="email" placeholder="you@example.com" value={email}
          onChange={(e) => setEmail(e.target.value)} required autoComplete="email" error={error} />
        <Button type="submit" size="lg" block disabled={busy}>{busy ? "Sending…" : "Send reset link"}</Button>
        <p className="auth__aside-text"><Link to="/login">Back to log in</Link></p>
      </form>
    </AuthLayout>
  );
}
