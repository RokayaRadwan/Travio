// Invitations (Home side menu): trips you've been invited to by email (FR-13), with
// Join trip (FR-14) and Decline (FR-15), the same actions as the invite link's page (UC-10).
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { Button } from "../components/Button.jsx";
import Card from "../components/Card.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import HomeSidebar from "../components/HomeSidebar.jsx";
import NotificationBell from "../components/NotificationBell.jsx";
import { bandFor } from "../lib/bands.jsx";
import { cityCode, formatRange, timeAgo } from "../lib/format";
import { useToast } from "../lib/toastContext";
import useTitle from "../lib/useTitle";
import "./Invitations.css";

const longDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

export default function Invitations() {
  useTitle("Invitations");
  const navigate = useNavigate();
  const toast = useToast();
  const [invitations, setInvitations] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null); // token being accepted or declined
  const [declining, setDeclining] = useState(null);
  const [declineError, setDeclineError] = useState("");

  useEffect(() => {
    api("/invitations")
      .then((data) => setInvitations(data.invitations))
      .catch((err) => setError(err.message));
  }, []);

  const drop = (token) => setInvitations((list) => list.filter((i) => i.token !== token));

  async function join(inv) {
    setBusy(inv.token);
    try {
      const { tripId } = await api(`/invitations/${inv.token}/accept`, { method: "POST" });
      navigate(`/trips/${tripId}`);
    } catch (err) {
      toast(err.message);
      if (err.status === 410) drop(inv.token);
      setBusy(null);
    }
  }

  async function decline() {
    setBusy(declining.token);
    setDeclineError("");
    try {
      await api(`/invitations/${declining.token}/decline`, { method: "POST" });
      drop(declining.token);
      toast(`You declined the invitation to ${declining.trip.name}`);
      setDeclining(null);
    } catch (err) {
      setDeclineError(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="home">
      <HomeSidebar active="invitations" />
      <main className="home-main">
        <div className="home-main__head">
          <h1 className="home-main__title">Invitations</h1>
          <NotificationBell />
        </div>
        <p className="invites-intro">Trips you've been invited to by email. An invite link someone sent you another way opens its own page.</p>

        {error && <p className="alert" role="alert">{error}</p>}
        {!invitations && !error && <p className="invites-intro">Loading invitations…</p>}
        {invitations?.length === 0 && (
          <Card className="invites-empty">
            <h2 className="invites-empty__title">No invitations right now</h2>
            <p>When an organizer invites your email to a trip, it shows up here.</p>
            <Link to="/" className="invites-empty__link">Back to my trips</Link>
          </Card>
        )}
        {invitations?.length > 0 && (
          <ul className="invites-list">
            {invitations.map((inv) => (
              <li key={inv.token}>
                <Card className="invite-card">
                  <div className="invite-card__band" style={{ background: bandFor(inv.trip.id).tint }} aria-hidden="true">
                    {cityCode(inv.trip.destination)}
                  </div>
                  <div className="invite-card__body">
                    <h2 className="invite-card__trip">{inv.trip.name}</h2>
                    <p className="invite-card__meta">
                      {formatRange(inv.trip.startDate, inv.trip.endDate)} · {inv.trip.destination} · {inv.trip.memberCount} {inv.trip.memberCount === 1 ? "member" : "members"}
                    </p>
                    <p className="invite-card__from">
                      {inv.invitedBy} invited you {timeAgo(inv.createdAt)}. Open until {longDate(inv.expiresAt)}.
                    </p>
                  </div>
                  <div className="invite-card__actions">
                    <Button onClick={() => join(inv)} disabled={!!busy}>{busy === inv.token && !declining ? "Joining…" : "Join trip"}</Button>
                    <Button variant="outline" onClick={() => { setDeclineError(""); setDeclining(inv); }} disabled={!!busy}>Decline</Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </main>

      {declining && (
        <ConfirmDialog
          icon="mail"
          title={`Decline the invitation to ${declining.trip.name}?`}
          confirmLabel="Decline"
          onConfirm={decline}
          onCancel={() => setDeclining(null)}
          busy={busy === declining.token}
          error={declineError}
        >
          {declining.invitedBy} will be told. To join later, you'll need a new invitation.
        </ConfirmDialog>
      )}
    </div>
  );
}
