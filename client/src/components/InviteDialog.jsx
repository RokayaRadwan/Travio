// UC-09 Invite members (Overlays.dc.html). The organizer shares a single-use
// link that expires in 7 days and sees the pending invitations, which can be
// cancelled. Inviting by email waits for email sending (FR-13), so it's hidden.
import { useEffect, useId, useRef, useState } from "react";
import { api } from "../api";
import { useToast } from "../lib/toastContext";
import CopyLink from "./CopyLink.jsx";
import Dialog, { DialogHeader } from "./Dialog.jsx";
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

  // Open with a link ready: if there's no pending one, make one.
  useEffect(() => {
    if (invites && invites.length === 0 && !autoCreated.current) {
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

  const latest = invites?.[0];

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
