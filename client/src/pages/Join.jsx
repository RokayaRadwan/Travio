// UC-10 Respond to invitation (Join.dc.html). Accept (FR-14) or decline (FR-15)
// from the link. Visitors log in or sign up and come straight back here.
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../authContext";
import { Button, ButtonLink } from "../components/Button.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import Logo from "../components/Logo.jsx";
import TicketCard from "../components/TicketCard.jsx";
import { cityCode, formatRange } from "../lib/format";
import useTitle from "../lib/useTitle";
import "./Join.css";

// The invite preview doesn't include the trip id, so the band colour is
// picked from the trip name instead.
const nameSeed = (name) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0);
const longDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

export default function Join() {
  const { token } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [invitation, setInvitation] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [declined, setDeclined] = useState(false);
  useTitle(invitation ? `Join ${invitation.trip.name}` : "Invitation");

  useEffect(() => {
    api(`/invitations/${token}`).then((data) => setInvitation(data.invitation)).catch((err) => setError(err.message));
  }, [token]);

  async function accept() {
    setBusy(true);
    setError("");
    try {
      const { tripId } = await api(`/invitations/${token}/accept`, { method: "POST" });
      navigate(`/trips/${tripId}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function decline() {
    setBusy(true);
    setError("");
    try {
      await api(`/invitations/${token}/decline`, { method: "POST" });
      setConfirmDecline(false);
      setDeclined(true);
    } catch (err) {
      setConfirmDecline(false);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const here = `/join/${token}`;
  let copy;
  let art = null;

  if (error && !invitation) {
    copy = (
      <>
        <h1 className="join__title">This invite link doesn't work.</h1>
        <p className="join__notice" role="alert">{error}</p>
        <ButtonLink to="/" variant="sun" size="lg">Go to Travio</ButtonLink>
      </>
    );
  } else if (!invitation || loading) {
    copy = <p className="join__loading">Loading invitation…</p>;
  } else {
    const { trip } = invitation;
    art = (
      <div className="join__ticket">
        <TicketCard
          tripId={nameSeed(trip.name)}
          code={cityCode(trip.destination)}
          title={trip.name}
          dates={`${formatRange(trip.startDate, trip.endDate)} · ${trip.destination}`}
          headingLevel={2}
          footer={
            <span className="join__members">
              {trip.memberCount} {trip.memberCount === 1 ? "member" : "members"} · organizer {invitation.invitedBy}
            </span>
          }
        />
      </div>
    );

    let actions;
    if (declined) {
      actions = (
        <>
          <p className="join__notice" role="status">You declined the invitation. If you change your mind, ask {invitation.invitedBy} for a new link.</p>
          <ButtonLink to="/" variant="sun" size="lg">Go to my trips</ButtonLink>
        </>
      );
    } else if (invitation.status !== "valid") {
      actions = (
        <>
          <p className="join__notice" role="alert">{invitation.message}</p>
          <ButtonLink to="/" variant="sun" size="lg">Go to my trips</ButtonLink>
        </>
      );
    } else if (user) {
      actions = (
        <>
          <div className="join__buttons">
            <Button variant="sun" size="lg" onClick={accept} disabled={busy}>{busy ? "Joining…" : "Join trip"}</Button>
            <Button variant="light" size="lg" onClick={() => setConfirmDecline(true)} disabled={busy}>Decline</Button>
          </div>
          <p className="join__fine">You'll join as {user.name}. This link works once and expires on {longDate(invitation.expiresAt)}.</p>
        </>
      );
    } else {
      actions = (
        <>
          <div className="join__buttons">
            <ButtonLink to={`/register?next=${encodeURIComponent(here)}`} variant="sun" size="lg">Sign up to join</ButtonLink>
            <ButtonLink to={`/login?next=${encodeURIComponent(here)}`} variant="light" size="lg">Log in</ButtonLink>
          </div>
          <p className="join__fine">This link works once and expires on {longDate(invitation.expiresAt)}.</p>
          <p className="join__box"><b>Not logged in?</b> Log in or create an account first. We'll bring you straight back here to join.</p>
        </>
      );
    }

    copy = (
      <>
        <div className="mono-label join__eyebrow">You're invited</div>
        <h1 className="join__title">{invitation.invitedBy} invited you on a trip.</h1>
        <p className="join__lead">Join to see the plan, vote on ideas and share expenses with the group.</p>
        {error && <p className="join__notice" role="alert">{error}</p>}
        {actions}
      </>
    );
  }

  return (
    <div className="join on-dark">
      <div className="join__top"><Logo inverse size={34} /></div>
      <main className="join__main">
        <div className="join__copy">{copy}</div>
        {art}
      </main>
      {confirmDecline && (
        <ConfirmDialog
          title={`Decline the invitation to ${invitation.trip.name}?`}
          confirmLabel="Decline invitation"
          onConfirm={decline}
          onCancel={() => setConfirmDecline(false)}
          busy={busy}
        >
          The link will stop working. If you change your mind, ask {invitation.invitedBy} for a new one.
        </ConfirmDialog>
      )}
    </div>
  );
}
