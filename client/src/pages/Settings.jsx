// UC-05 Manage profile and settings (FR-08): your name, email and password.
import { useState } from "react";
import { api } from "../api";
import { useAuth } from "../authContext";
import { Button } from "../components/Button.jsx";
import Card from "../components/Card.jsx";
import Field from "../components/Field.jsx";
import HomeSidebar from "../components/HomeSidebar.jsx";
import NotificationBell from "../components/NotificationBell.jsx";
import { useToast } from "../lib/toastContext";
import useTitle from "../lib/useTitle";
import "./Settings.css";

// Sends a form and keeps its field errors. Returns [state, submit].
function useForm(send) {
  const [state, setState] = useState({ busy: false, error: "", fields: {} });
  async function submit(e) {
    e.preventDefault();
    setState({ busy: true, error: "", fields: {} });
    try {
      await send();
      setState({ busy: false, error: "", fields: {} });
    } catch (err) {
      const fields = err.fields || {};
      setState({ busy: false, error: Object.keys(fields).length ? "" : err.message, fields });
    }
  }
  return [state, submit];
}

function ProfileForm() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const emailChanged = email.trim().toLowerCase() !== user.email;

  const [state, submit] = useForm(async () => {
    const body = { name, email, ...(emailChanged && { currentPassword }) };
    const { user: saved } = await api("/account/profile", { method: "PUT", body });
    updateUser(saved);
    setName(saved.name);
    setEmail(saved.email);
    setCurrentPassword("");
    toast("Profile saved");
  });

  return (
    <Card as="section" className="settings-card" aria-labelledby="profile-title">
      <h2 id="profile-title" className="settings-card__title">Profile</h2>
      <p className="settings-card__text">Your name is what other members see on trips, expenses and proposals.</p>
      <form className="settings-form" noValidate onSubmit={submit}>
        <Field id="profile-name" label="Full name" value={name} onChange={(e) => setName(e.target.value)}
          autoComplete="name" error={state.fields.name} required />
        <Field id="profile-email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
          autoComplete="email" error={state.fields.email} hint="You log in with this email." required />
        {emailChanged && (
          <Field id="profile-current-password" label="Current password" type="password" value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password"
            hint="Needed to change your email." error={state.fields.currentPassword} required />
        )}
        {state.error && <p className="alert" role="alert">{state.error}</p>}
        <div><Button type="submit" disabled={state.busy}>{state.busy ? "Saving…" : "Save profile"}</Button></div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [state, submit] = useForm(async () => {
    await api("/account/password", { method: "PUT", body: { currentPassword, newPassword } });
    setCurrentPassword("");
    setNewPassword("");
    toast("Password changed. You've been logged out everywhere else");
  });

  return (
    <Card as="section" className="settings-card" aria-labelledby="password-title">
      <h2 id="password-title" className="settings-card__title">Password</h2>
      <p className="settings-card__text">Changing it logs you out on every other device.</p>
      <form className="settings-form" noValidate onSubmit={submit}>
        <Field id="password-current" label="Current password" type="password" value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password"
          error={state.fields.currentPassword} required />
        <Field id="password-new" label="New password" type="password" value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password"
          hint="At least 8 characters." error={state.fields.newPassword} required />
        {state.error && <p className="alert" role="alert">{state.error}</p>}
        <div><Button type="submit" disabled={state.busy}>{state.busy ? "Changing…" : "Change password"}</Button></div>
      </form>
    </Card>
  );
}

export default function Settings() {
  useTitle("Settings");
  return (
    <div className="home">
      <HomeSidebar active="settings" />
      <main className="home-main">
        <div className="home-main__head">
          <h1 className="home-main__title">Settings</h1>
          <NotificationBell />
        </div>
        <div className="settings-grid">
          <ProfileForm />
          <PasswordForm />
        </div>
      </main>
    </div>
  );
}
