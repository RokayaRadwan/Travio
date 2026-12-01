// Trip page (Trip.dc.html): header band, members (UC-12 remove member) and
// the organizer's invite link card (UC-09). Itinerary, Expenses, Votes and Map
// tabs stay disabled until Jana's and Rokaya's routes exist.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import AppHeader from "../components/AppHeader.jsx";
import { Avatar, AvatarStack } from "../components/Avatar.jsx";
import { Button } from "../components/Button.jsx";
import Card from "../components/Card.jsx";
import Field from "../components/Field.jsx";
import Icon from "../components/Icon.jsx";
import Pill from "../components/Pill.jsx";
import Tabs from "../components/Tabs.jsx";
import { bandFor } from "../lib/bands.jsx";
import { cityCode, formatRange } from "../lib/format";
import useTitle from "../lib/useTitle";
import "./Trip.css";

const TABS = [
  { id: "itinerary", label: "Itinerary", soon: true },
  { id: "expenses", label: "Expenses", soon: true },
  { id: "votes", label: "Votes", soon: true },
  { id: "map", label: "Map", soon: true },
  { id: "members", label: "Members" },
];

function InviteCard({ invite, busy, error, onCreate, onReset, headingRef }) {
  const [email, setEmail] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite.link);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  }

  function submit(e) {
    e.preventDefault();
    setCopied(false);
    onCreate(email.trim() || undefined).then((ok) => ok && setEmail(""));
  }

  return (
    <Card className="trip-invite" aria-labelledby="invite-title">
      <h2 id="invite-title" className="trip-card-title" tabIndex={-1} ref={headingRef}>Invite link</h2>

      {invite ? (
        <>
          <p className="trip-invite__text">
            Send it to one person. It works once and expires on {new Date(invite.expiresAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}.
          </p>
          <div className="trip-invite__box">
            <span className="trip-invite__link" title={invite.link}>{invite.link.replace(/^https?:\/\//, "")}</span>
            <Button size="sm" onClick={copy}>{copied ? "Copied" : "Copy"}</Button>
          </div>
          <p className="sr-only" aria-live="polite">{copied ? "Invite link copied" : ""}</p>
          {copyFailed && <p className="trip-invite__hint">Couldn't copy automatically. Select the link above and copy it.</p>}
          {invite.email && <p className="trip-invite__hint">Noted for {invite.email}. Email sending isn't built yet, so send the link yourself.</p>}
          <button type="button" className="trip-invite__again" onClick={() => { setCopied(false); onReset(); }}>Create another link</button>
        </>
      ) : (
        <form className="trip-invite__form" onSubmit={submit} noValidate>
          <p className="trip-invite__text">Each link works once and expires after 7 days. Send it to one person.</p>
          <Field id="invite-email" label="Their email (optional)" type="email" placeholder="friend@example.com"
            value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
          <Button type="submit" block disabled={busy}>{busy ? "Creating…" : "Create invite link"}</Button>
        </form>
      )}
      {error && <p className="alert trip-invite__error" role="alert">{error}</p>}
    </Card>
  );
}

export default function Trip() {
  const { tripId } = useParams();
  const [trip, setTrip] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [memberError, setMemberError] = useState("");
  const [invite, setInvite] = useState(null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const inviteHeading = useRef(null);
  useTitle(trip?.name || "Trip");

  const load = useCallback(() => {
    api(`/trips/${tripId}`).then((data) => setTrip(data.trip)).catch((err) => setLoadError(err.message));
  }, [tripId]);

  useEffect(load, [load]);

  async function createInvite(email) {
    setInviteError("");
    setInviteBusy(true);
    try {
      const { invitation } = await api(`/trips/${tripId}/invitations`, { method: "POST", body: { email } });
      setInvite(invitation);
      return true;
    } catch (err) {
      setInviteError(err.message);
      return false;
    } finally {
      setInviteBusy(false);
    }
  }

  // Header "Invite" button: make a link (if there isn't one) and move focus to the card.
  async function inviteFromHeader() {
    if (!invite) await createInvite();
    inviteHeading.current?.focus();
    inviteHeading.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function removeMember(member) {
    if (!window.confirm(`Remove ${member.name} from this trip?`)) return;
    setMemberError("");
    try {
      await api(`/trips/${tripId}/members/${member.membershipId}`, { method: "DELETE" });
      load();
    } catch (err) {
      setMemberError(err.message);
    }
  }

  if (loadError) {
    return (
      <>
        <AppHeader back={{ to: "/", label: "My trips" }} />
        <main className="trip-wrap trip-message">
          <Card>
            <h1 className="trip-card-title">{loadError}</h1>
            <p className="trip-message__text">You may not be a member of this trip, or it no longer exists.</p>
            <Link to="/">Back to my trips</Link>
          </Card>
        </main>
      </>
    );
  }
  if (!trip) {
    return <><AppHeader back={{ to: "/", label: "My trips" }} /><p className="page-loading">Loading trip…</p></>;
  }

  const isOrganizer = trip.role === "organizer";
  const band = bandFor(trip.id);

  return (
    <>
      <AppHeader back={{ to: "/", label: "My trips" }} />
      <main>
        <section className="trip-wrap trip-top">
          <div className="trip-band" style={{ background: band.tint }}>
            <svg className="trip-band__sea" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <path d="M0 40c100-20 160 20 260 0s160-20 260 0 160 20 260 0 160-20 260 0 120 10 160 10v70H0z" fill="#0F766E" />
              <path d="M0 70c100-20 160 20 260 0s160-20 260 0 160 20 260 0 160-20 260 0 120 10 160 10" fill="none" stroke="#7FD1C4" strokeWidth="5" />
            </svg>
            <svg className="trip-band__sun" viewBox="0 0 120 120" aria-hidden="true" focusable="false"><circle cx="60" cy="60" r="44" fill="#FFC857" /></svg>

            <div className="trip-band__info">
              <div className="trip-band__route">
                <span className="trip-band__code">{cityCode(trip.destination)}</span>
                <Pill>{isOrganizer ? "You're the organizer" : "You're a participant"}</Pill>
              </div>
              <h1 className="trip-band__title">{trip.name}</h1>
              <div className="trip-band__meta">{formatRange(trip.startDate, trip.endDate)} · {trip.destination}</div>
              {trip.description && <p className="trip-band__desc">{trip.description}</p>}
            </div>

            <div className="trip-band__people">
              <AvatarStack names={trip.members.map((m) => m.name)} ring={band.tint} />
              {isOrganizer && (
                <Button onClick={inviteFromHeader} disabled={inviteBusy}><Icon name="link" size={16} strokeWidth={2} />Invite</Button>
              )}
            </div>
          </div>

          <div className="trip-tabs">
            <Tabs label="Trip sections" idPrefix="trip" tabs={TABS} active="members" />
          </div>
        </section>

        <section className="trip-wrap trip-body">
          <Card className="trip-main" id="trip-panel" role="tabpanel" aria-labelledby="trip-members">
            <div className="trip-main__head">
              <h2 className="trip-card-title">Members</h2>
              <span className="trip-main__count">{trip.members.length} {trip.members.length === 1 ? "person" : "people"}</span>
            </div>
            {memberError && <p className="alert" role="alert">{memberError}</p>}
            <ul className="trip-members">
              {trip.members.map((m, i) => (
                <li key={m.membershipId} className="trip-member">
                  <Avatar name={m.name} index={i} size={40} label={false} />
                  <div className="trip-member__who">
                    <div className="trip-member__name">{m.name}</div>
                    <div className="trip-member__email">{m.email}</div>
                  </div>
                  {m.role === "organizer" ? (
                    <Pill>Organizer</Pill>
                  ) : isOrganizer ? (
                    <Button variant="outline" size="sm" onClick={() => removeMember(m)} aria-label={`Remove ${m.name} from the trip`}>Remove</Button>
                  ) : (
                    <Pill tone="white" className="trip-member__role">Participant</Pill>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          {isOrganizer && (
            <aside className="trip-side">
              <InviteCard
                invite={invite}
                busy={inviteBusy}
                error={inviteError}
                onCreate={createInvite}
                onReset={() => { setInvite(null); setInviteError(""); }}
                headingRef={inviteHeading}
              />
            </aside>
          )}
        </section>
      </main>
    </>
  );
}
