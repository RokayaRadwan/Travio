// UC-10 Respond to invitation. Not drawn in the designs: a centred TicketCard
// preview of the trip + "Join trip", or log in / sign up links for visitors,
// who come straight back here afterwards (alternate flow → UC-01).
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../authContext";
import AppHeader from "../components/AppHeader.jsx";
import { Button, ButtonLink } from "../components/Button.jsx";
import TicketCard from "../components/TicketCard.jsx";
import { cityCode, formatRange } from "../lib/format";
import useTitle from "../lib/useTitle";
import "./Join.css";

// The invite preview doesn't include the trip id, so the band colour is
// picked from the trip name instead.
const nameSeed = (name) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0);

export default function Join() {
  const { token } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [invitation, setInvitation] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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

  const here = `/join/${token}`;
  let body;

  if (error && !invitation) {
    body = (
      <div className="join__box">
        <h1 className="join__title">This invite link doesn't work</h1>
        <p className="alert" role="alert">{error}</p>
        <Link to="/" className="join__home">Go to Travio</Link>
      </div>
    );
  } else if (!invitation || loading) {
    body = <p className="page-loading">Loading invitation…</p>;
  } else {
    const { trip } = invitation;
    body = (
      <div className="join__box">
        <div>
          <div className="mono-label join__eyebrow">You're invited</div>
          <h1 className="join__title">{invitation.invitedBy} invited you to join</h1>
        </div>

        <TicketCard
          tripId={nameSeed(trip.name)}
          code={cityCode(trip.destination)}
          title={trip.name}
          dates={`${formatRange(trip.startDate, trip.endDate)} · ${trip.destination}`}
          headingLevel={2}
          footer={<span className="join__from">Invited by <b>{invitation.invitedBy}</b></span>}
        />

        {error && <p className="alert" role="alert">{error}</p>}

        {invitation.status !== "valid" ? (
          <p className="alert" role="alert">{invitation.message}</p>
        ) : user ? (
          <div className="join__actions">
            <Button size="lg" block onClick={accept} disabled={busy}>{busy ? "Joining…" : "Join trip"}</Button>
            <p className="join__note">You'll join as {user.name}.</p>
          </div>
        ) : (
          <div className="join__actions">
            <ButtonLink to={`/register?next=${encodeURIComponent(here)}`} size="lg" block>Sign up to join</ButtonLink>
            <p className="join__note">Already have an account? <Link to={`/login?next=${encodeURIComponent(here)}`}>Log in</Link></p>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <AppHeader />
      <main className="join">{body}</main>
    </>
  );
}
