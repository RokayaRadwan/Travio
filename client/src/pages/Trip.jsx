// Trip page (Trip.dc.html): header band, tabs, the Itinerary and Decisions tabs
// (Jana: UC-13 to UC-20, in ../itinerary), members (UC-12 remove member),
// the organizer's invite link card and dialog (UC-09), and the Expenses tab with
// the Budget and Balances cards (Rokaya: UC-22 to UC-28), and Documents (Jana: UC-21).
// Live updates (FR-30, FR-39, FR-57): liveVersion goes up when another member changes something,
// and the open tab loads its data again.
import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../authContext";
import AppHeader from "../components/AppHeader.jsx";
import { Avatar, AvatarStack } from "../components/Avatar.jsx";
import BalancesCard from "../components/BalancesCard.jsx";
import { Button } from "../components/Button.jsx";
import Card from "../components/Card.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import CopyLink from "../components/CopyLink.jsx";
import DocumentsPanel from "../components/DocumentsPanel.jsx";
import EditTripDialog from "../components/EditTripDialog.jsx";
import ExpensesPanel from "../components/ExpensesPanel.jsx";
import Icon from "../components/Icon.jsx";
import InviteDialog from "../components/InviteDialog.jsx";
import Pill from "../components/Pill.jsx";
import ReportDialog from "../components/ReportDialog.jsx";
import Tabs from "../components/Tabs.jsx";
import Decisions from "../itinerary/Decisions.jsx";
import { tripDays } from "../itinerary/helpers";
import Itinerary from "../itinerary/Itinerary.jsx";
import { bandFor } from "../lib/bands.jsx";
import { cityCode, formatRange } from "../lib/format";
import { useToast } from "../lib/toastContext";
import useTitle from "../lib/useTitle";
import useTripLive from "../lib/useTripLive";
import "./Trip.css";

const TABS = [
  { id: "itinerary", label: "Itinerary", icon: "calendar" },
  { id: "decisions", label: "Decisions", icon: "ballot" },
  { id: "expenses", label: "Expenses", icon: "receipt" },
  { id: "documents", label: "Documents", icon: "file" },
  { id: "members", label: "Members", icon: "users" },
];
const TAB_IDS = TABS.map((t) => t.id);

const shortDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const weekdayDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

function MembersPanel({ trip, invites, isOrganizer, meId, onInvite, onRemove, onReport }) {
  return (
    <>
      <div className="trip-panel__head">
        <h2 className="trip-panel__title">Members · {trip.members.length}</h2>
        {isOrganizer && <Button onClick={onInvite}><Icon name="link" size={16} strokeWidth={2} />Invite people</Button>}
      </div>
      <ul className="trip-members">
        {trip.members.map((m, i) => (
          <li key={m.membershipId} className="trip-member">
            <Avatar name={m.name} index={i} size={40} label={false} />
            <div className="trip-member__who">
              <div className="trip-member__name">
                <b>{m.name}</b>{m.userId === meId && <span className="trip-member__you"> (you)</span>}
              </div>
              <div className="trip-member__meta">Joined {shortDate(m.joinedAt)}</div>
            </div>
            {m.role === "organizer" ? <Pill>Organizer</Pill> : <Pill tone="grey">Participant</Pill>}
            {isOrganizer && m.role !== "organizer" && (
              <button type="button" className="trip-member__remove" onClick={() => onRemove(m)} aria-label={`Remove ${m.name} from the trip`}>
                Remove
              </button>
            )}
            {m.userId !== meId && (
              <button type="button" className="trip-member__report" onClick={() => onReport(m)} aria-label={`Report ${m.name}`} title={`Report ${m.name}`}>
                <Icon name="flag" size={16} strokeWidth={2} />
              </button>
            )}
          </li>
        ))}
        {invites?.map((inv) => (
          <li key={`inv-${inv.id}`} className="trip-member trip-member--pending">
            <span className="trip-member__pending-icon" aria-hidden="true"><Icon name="mail" size={16} strokeWidth={2} /></span>
            <div className="trip-member__who">
              <div className="trip-member__name">{inv.email || "Invite link (not used yet)"}</div>
              <div className="trip-member__meta">Invited · expires {weekdayDate(inv.expiresAt)}</div>
            </div>
            <Pill tone="warn">Pending</Pill>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Trip() {
  const { tripId } = useParams();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();
  const [trip, setTrip] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [invites, setInvites] = useState(null); // organizer only: pending invitations
  // Coming from "Create trip and invite people" (?invite=1): start with the Invite dialog open.
  const [inviteOpen, setInviteOpen] = useState(() => params.get("invite") === "1");
  const [editOpen, setEditOpen] = useState(false);
  const [removing, setRemoving] = useState(null); // member awaiting confirmation
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [reporting, setReporting] = useState(null); // member being reported (UC-30)
  // Selected tab; ?tab=expenses opens a tab directly, so a reload keeps it.
  // Itinerary is the first tab, so it's the default.
  const [tab, setTab] = useState(() => (TAB_IDS.includes(params.get("tab")) ? params.get("tab") : "itinerary"));
  const [proposeDay, setProposeDay] = useState(null); // "Propose activity" on the itinerary
  const [openProposals, setOpenProposals] = useState(0); // badge on the Decisions tab
  const [itineraryKey, setItineraryKey] = useState(0); // bumped to reload after an approval
  const [moneyVersion, setMoneyVersion] = useState(0); // bumped after expense changes to refresh balances
  const [expenseFilter, setExpenseFilter] = useState({}); // { category?, membershipId? } for the Expenses list
  const [liveVersion, setLiveVersion] = useState(0);
  const connectionLost = useTripLive(tripId, () => setLiveVersion((v) => v + 1));
  useTitle(trip?.name || "Trip");

  const load = useCallback(() => {
    api(`/trips/${tripId}`).then((data) => setTrip(data.trip)).catch((err) => setLoadError(err.message));
  }, [tripId]);

  useEffect(load, [load]);

  const isOrganizer = trip?.role === "organizer";

  useEffect(() => {
    if (!isOrganizer) return;
    api(`/trips/${tripId}/invitations`).then((data) => setInvites(data.invitations)).catch(() => setInvites([]));
  }, [isOrganizer, tripId]);

  // Drop ?invite=1 from the address so a reload doesn't reopen the dialog.
  useEffect(() => {
    if (params.get("invite")) setParams({}, { replace: true });
  }, [params, setParams]);

  // Open proposals for the Decisions badge (the tab refreshes it when it loads).
  useEffect(() => {
    api(`/trips/${tripId}/proposals`)
      .then((data) => setOpenProposals(data.proposals.filter((p) => p.status === "open").length))
      .catch(() => {});
  }, [tripId, liveVersion]);

  function selectTab(id) {
    setTab(id);
    setParams(id === "itinerary" ? {} : { tab: id }, { replace: true });
  }

  async function confirmRemove() {
    setRemoveBusy(true);
    setRemoveError("");
    try {
      await api(`/trips/${tripId}/members/${removing.membershipId}`, { method: "DELETE" });
      toast(`${removing.name} was removed from the trip`);
      setRemoving(null);
      load();
    } catch (err) {
      setRemoveError(err.message);
    } finally {
      setRemoveBusy(false);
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

  const band = bandFor(trip.id);
  const latestInvite = invites?.find((i) => !i.email); // links emailed to someone are theirs (FR-13)
  const meMembershipId = trip.members.find((m) => m.userId === user?.id)?.membershipId;

  function renderPanel() {
    if (tab === "itinerary") {
      return (
        <Itinerary key={itineraryKey} tripId={trip.id} isOrganizer={isOrganizer} version={liveVersion}
          onPropose={(day) => { setProposeDay(day); selectTab("decisions"); }} />
      );
    }
    if (tab === "decisions") {
      return (
        <Decisions tripId={trip.id} days={tripDays(trip.startDate, trip.endDate)} destination={trip.destination} isOrganizer={isOrganizer} version={liveVersion}
          proposeDay={proposeDay} onProposeDayUsed={() => setProposeDay(null)}
          onItineraryChanged={() => setItineraryKey((k) => k + 1)} onOpenCount={setOpenProposals} />
      );
    }
    if (tab === "documents") return <DocumentsPanel tripId={trip.id} version={liveVersion} />;
    if (tab === "expenses") {
      return (
        <ExpensesPanel tripId={trip.id} members={trip.members} meMembershipId={meMembershipId}
          filter={expenseFilter} onFilterChange={setExpenseFilter} version={liveVersion}
          onChanged={() => setMoneyVersion((v) => v + 1)} />
      );
    }
    return (
      <MembersPanel
        trip={trip}
        invites={invites}
        isOrganizer={isOrganizer}
        meId={user?.id}
        onInvite={() => setInviteOpen(true)}
        onRemove={(m) => { setRemoveError(""); setRemoving(m); }}
        onReport={setReporting}
      />
    );
  }

  function renderSide() {
    if (tab === "expenses") {
      return (
        <aside className="trip-side">
          <BalancesCard tripId={trip.id} meMembershipId={meMembershipId} isOrganizer={isOrganizer}
            version={moneyVersion + liveVersion} onFilter={setExpenseFilter} />
        </aside>
      );
    }
    if (!isOrganizer) return null;
    return (
      <aside className="trip-side">
        <Card className="trip-side-card">
          <h2 className="trip-card-title">Invite link</h2>
          <p className="trip-side-card__text">Each link works for one person and expires after 7 days.</p>
          {latestInvite ? (
            <>
              <CopyLink link={latestInvite.link} />
              <button type="button" className="trip-side-card__more" onClick={() => setInviteOpen(true)}>
                Manage invitations{invites.length > 1 ? ` (${invites.length} pending)` : ""}
              </button>
            </>
          ) : (
            <Button block onClick={() => setInviteOpen(true)}>Create invite link</Button>
          )}
        </Card>
      </aside>
    );
  }

  return (
    <>
      <AppHeader back={{ to: "/", label: "My trips" }} />
      <main>
        {connectionLost && <p className="trip-reconnect" role="status">Reconnecting…</p>}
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
                <>
                  <Button onClick={() => setInviteOpen(true)}><Icon name="link" size={16} strokeWidth={2} />Invite</Button>
                  <button type="button" className="trip-band__edit" aria-label="Edit trip details" onClick={() => setEditOpen(true)}>
                    <Icon name="pencil" size={20} strokeWidth={1.8} />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="trip-tabs">
            <Tabs label="Trip sections" idPrefix="trip" active={tab} onChange={selectTab}
              tabs={TABS.map((t) => (t.id === "decisions" ? { ...t, badge: openProposals } : t))} />
          </div>
        </section>

        <section className="trip-wrap trip-body">
          <Card className="trip-main" id="trip-panel" role="tabpanel" aria-labelledby={`trip-${tab}`}>
            {renderPanel()}
          </Card>
          {renderSide()}
        </section>
      </main>

      {inviteOpen && isOrganizer && (
        <InviteDialog tripId={trip.id} invites={invites} onInvitesChange={setInvites} onClose={() => setInviteOpen(false)} />
      )}
      {editOpen && isOrganizer && (
        <EditTripDialog
          trip={trip}
          onClose={() => setEditOpen(false)}
          onSaved={(updated, deleted) => {
            setTrip((prev) => ({ ...prev, ...updated }));
            setItineraryKey((k) => k + 1);
            setEditOpen(false);
            const n = (count, one, many) => count && `${count} ${count === 1 ? one : many}`;
            const gone = [
              n(deleted?.activities, "activity", "activities"),
              n(deleted?.proposals, "open proposal", "open proposals"),
            ].filter(Boolean);
            toast(gone.length ? `Trip updated. Deleted ${gone.join(" and ")} on the removed days` : "Trip updated");
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          icon="userMinus"
          title={`Remove ${removing.name} from the trip?`}
          confirmLabel={`Remove ${removing.name.split(" ")[0]}`}
          onConfirm={confirmRemove}
          onCancel={() => setRemoving(null)}
          busy={removeBusy}
          error={removeError}
        >
          They'll lose access to the trip straight away. You can invite them again later.
        </ConfirmDialog>
      )}
      {reporting && (
        <ReportDialog
          tripId={trip.id}
          member={reporting}
          onClose={() => setReporting(null)}
          onSent={() => { setReporting(null); toast("Report sent. An administrator will review it."); }}
        />
      )}
    </>
  );
}