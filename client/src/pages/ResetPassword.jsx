// UC-03 Reset forgotten password, step 2: the emailed link opens this page (FR-06).
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../authContext";
import AuthLayout from "../components/AuthLayout.jsx";
import { Button } from "../components/Button.jsx";
import Field from "../components/Field.jsx";
import homeFor from "../lib/homeFor";
import { useToast } from "../lib/toastContext";
import useTitle from "../lib/useTitle";

export default function ResetPassword() {
  useTitle("Choose a new password");
  const { token } = useParams();
  const { updateUser } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [link, setLink] = useState({ loading: true }); // { email } or { dead: message }
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/auth/reset-password/${encodeURIComponent(token)}`)
      .then((data) => setLink({ email: data.email }))
      .catch((err) => setLink({ dead: err.message }));
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { user } = await api(`/auth/reset-password/${encodeURIComponent(token)}`, { method: "POST", body: { password } });
      updateUser(user);
      toast("Password changed. You're logged in");
      navigate(homeFor(user, "/"), { replace: true });
    } catch (err) {
      if (err.status === 410) setLink({ dead: err.message });
      else setError(err.fields?.password || err.message);
      setBusy(false);
    }
  }

  if (link.loading) return <p className="page-loading">Loading…</p>;

  if (link.dead) {
    return (
      <AuthLayout mode="reset" title="This link no longer works" subtitle={link.dead}>
        <p className="auth__aside-text"><Link to="/forgot-password">Send a new link</Link> · <Link to="/login">Log in</Link></p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout mode="reset" title="Choose a new password" subtitle={`For ${link.email}. You'll be logged out everywhere else.`}>
      <form onSubmit={handleSubmit} className="auth__form" noValidate>
        <Field id="new-password" label="New password" type="password" value={password} hint="At least 8 characters."
          onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" error={error} />
        <Button type="submit" size="lg" block disabled={busy}>{busy ? "Saving…" : "Save new password"}</Button>
      </form>
    </AuthLayout>
  );
}
