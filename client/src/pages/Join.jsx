// UC-10 Respond to invitation. Works for visitors too: they log in or
// register and come straight back here (alternate flow → UC-01).
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, formatDate } from "../api";
import { useAuth } from "../authContext";

export default function Join() {
  const { token } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [invitation, setInvitation] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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

  if (error && !invitation) return <main className="page narrow"><p className="alert">{error}</p></main>;
  if (!invitation || loading) return <main className="page narrow"><p>Loading invitation…</p></main>;

  const { trip } = invitation;
  const here = `/join/${token}`;

  return (
    <main className="page narrow">
      <h1>Join {trip.name}</h1>
      <p>{invitation.invitedBy} invited you to {trip.destination}, {formatDate(trip.startDate)} – {formatDate(trip.endDate)}.</p>
      {error && <p className="alert" role="alert">{error}</p>}

      {invitation.status !== "valid" ? (
        <p className="alert">{invitation.message}</p>
      ) : user ? (
        <button onClick={accept} disabled={busy}>{busy ? "Joining…" : `Join as ${user.name}`}</button>
      ) : (
        <div className="stack">
          <Link className="button" to={`/register?next=${encodeURIComponent(here)}`}>Create an account to join</Link>
          <p>Already have an account? <Link to={`/login?next=${encodeURIComponent(here)}`}>Log in</Link></p>
        </div>
      )}
    </main>
  );
}
