// Trip overview: details, members, invite link (UC-09), remove member (UC-12).
// Jana's itinerary and Rokaya's expenses/budget pages link from here.
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, formatDate } from "../api";

export default function Trip() {
  const { tripId } = useParams();
  const [trip, setTrip] = useState(null);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    api(`/trips/${tripId}`).then((data) => setTrip(data.trip)).catch((err) => setError(err.message));
  }, [tripId]);

  useEffect(load, [load]);

  async function createInvite(e) {
    e.preventDefault();
    setInviteError("");
    setCopied(false);
    try {
      const { invitation } = await api(`/trips/${tripId}/invitations`, { method: "POST", body: { email: inviteEmail || undefined } });
      setInvite(invitation);
      setInviteEmail("");
    } catch (err) {
      setInviteError(err.message);
    }
  }

  async function copyLink() {
    await navigator.clipboard.writeText(invite.link);
    setCopied(true);
  }

  async function removeMember(member) {
    if (!window.confirm(`Remove ${member.name} from this trip?`)) return;
    try {
      await api(`/trips/${tripId}/members/${member.membershipId}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (error) return <main className="page"><p className="alert">{error}</p><Link to="/">← My trips</Link></main>;
  if (!trip) return <main className="page"><p>Loading trip…</p></main>;

  const isOrganizer = trip.role === "organizer";

  return (
    <main className="page">
      <p><Link to="/">← My trips</Link></p>
      <h1>{trip.name}</h1>
      <p className="muted">{trip.destination} · {formatDate(trip.startDate)} – {formatDate(trip.endDate)}</p>
      {trip.description && <p>{trip.description}</p>}

      <nav className="trip-nav">
        <span className="tab active">Overview</span>
        {/* Jana: <Link to={`/trips/${trip.id}/itinerary`} className="tab">Itinerary</Link> */}
        {/* Rokaya: <Link to={`/trips/${trip.id}/expenses`} className="tab">Expenses</Link> */}
      </nav>

      <section>
        <h2>Members ({trip.members.length})</h2>
        <ul className="member-list">
          {trip.members.map((m) => (
            <li key={m.membershipId}>
              <span>{m.name} <span className="muted">{m.email}</span></span>
              {m.role === "organizer" ? <span className="badge">Organizer</span>
                : isOrganizer && <button className="link-button danger" onClick={() => removeMember(m)}>Remove</button>}
            </li>
          ))}
        </ul>
      </section>

      {isOrganizer && (
        <section>
          <h2>Invite members</h2>
          <p className="muted">Each link works once and expires after 7 days. Send it to one person.</p>
          <form onSubmit={createInvite} className="inline-form">
            <input type="email" placeholder="Their email (optional)" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} aria-label="Invitee email" />
            <button type="submit">Create invite link</button>
          </form>
          {inviteError && <p className="field-error">{inviteError}</p>}
          {invite && (
            <div className="invite-box">
              <code>{invite.link}</code>
              <button onClick={copyLink}>{copied ? "Copied" : "Copy"}</button>
              <span className="muted">Expires {new Date(invite.expiresAt).toLocaleString()}</span>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
