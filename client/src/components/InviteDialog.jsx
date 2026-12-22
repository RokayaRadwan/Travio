// UC-09 Invite members (Overlays.dc.html). The organizer shares a single-use
// link that expires in 7 days, or sends one to an email address (FR-13), and sees
// the pending invitations, which can be cancelled.
import { useEffect, useId, useRef, useState } from "react";
import { api } from "../api";
import { useToast } from "../lib/toastContext";
import { Button } from "./Button.jsx";
import CopyLink from "./CopyLink.jsx";
import Dialog, { DialogHeader } from "./Dialog.jsx";
import Field from "./Field.jsx";
import "./InviteDialog.css";

const shortDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

function ago(iso) {
  const mins = Math.round((Date.now() - new Date(iso)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export default function InviteDialog({ tripId, invites, onInvitesChange, onClose }) {
  const titleId = useId();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const autoCreated = useRef(false);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [sending, setSending] = useState(false);

  async function makeLink({ quiet = false } = {}) {
    setBusy(true);
    setError("");
    try {
      const { invitation } = await api(`/trips/${tripId}/invitations`, { method: "POST", body: {} });
      onInvitesChange((list) => [invitation, ...(list || [])]);
      if (!quiet) toast("New invite link ready");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // FR-13: a link of its own, emailed to that address.
  async function sendByEmail(e) {
    e.preventDefault();
    setEmailError("");
    setError("");
    setSending(true);
    try {
      const { invitation, emailed } = await api(`/trips/${tripId}/invitations`, { method: "POST", body: { email } });
      onInvitesChange((list) => [invitation, ...(list || [])]);
      setEmail("");
      toast(emailed ? `Invitation sent to ${invitation.email}` : `Couldn't send the email. Share the link with ${invitation.email} yourself`);
    } catch (err) {
      if (err.fields?.email) setEmailError(err.fields.email);
      else setError(err.message);
    } finally {
      setSending(false);
    }
  }

  // The link to share is the newest one not made for an email address.
  const latest = invites?.find((i) => !i.email);

  // Open with a link ready: if there's no pending one, make one.
  useEffect(() => {
    if (invites && !latest && !autoCreated.current) {
      autoCreated.current = true;
      makeLink({ quiet: true });
    }
  });

  async function cancel(invite) {
    setError("");
    try {
      await api(`/trips/${tripId}/invitations/${invite.id}`, { method: "DELETE" });
      onInvitesChange((list) => list.filter((i) => i.id !== invite.id));
      toast("Invitation cancelled");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      <DialogHeader id={titleId} title="Invite people" onClose={onClose} />

      <div className="invite__section">
        <div className="mono-label invite__label">Share a link</div>
        {latest ? <CopyLink link={latest.link} /> : <p className="invite__muted">{busy ? "Making a link…" : "No link yet."}</p>}
        <p className="invite__muted">
          Works for one person and expires in 7 days.{" "}
          <button type="button" className="invite__link-btn" onClick={() => makeLink()} disabled={busy}>Make a new link</button>
        </p>
      </div>

      <form className="invite__section invite__email" onSubmit={sendByEmail} noValidate>
        <div className="mono-label invite__label">Or send it by email</div>
        <div className="invite__email-row">
          <Field id="invite-email" label="Email address" type="email" placeholder="friend@example.com" value={email}
            onChange={(e) => setEmail(e.target.value)} error={emailError} autoComplete="off" required />
          <Button type="submit" disabled={sending || !email.trim()}>{sending ? "Sending…" : "Send invite"}</Button>
        </div>
        <p className="invite__muted">They get their own link, which also expires in 7 days.</p>
      </form>

      {error && <p className="alert" role="alert">{error}</p>}

      {invites && invites.length > 0 && (
        <div className="invite__pending">
          <div className="mono-label invite__label">Pending · {invites.length}</div>
          <ul className="invite__list">
            {invites.map((inv) => (
              <li key={inv.id} className="invite__row">
                <div className="invite__who">
                  <span className="invite__name">{inv.email || "Invite link"}</span>
                  <span className="invite__meta">Created {ago(inv.createdAt)} · expires {shortDate(inv.expiresAt)}</span>
                </div>
                <button type="button" className="invite__cancel" onClick={() => cancel(inv)}
                  aria-label={`Cancel the invitation created ${ago(inv.createdAt)}`}>Cancel</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dialog>
  );
}
