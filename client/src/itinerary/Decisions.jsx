// Jana — Decisions tab: propose activities, vote, and decide (UC-18 to UC-20)
// Restyled from Trip.dc.html; the state, fetch and error handling are Jana's.
// Changes for the merge: real login replaces the viewer/x-user headers,
// messages are toasts, and the trip page shows the open-proposal count.
import { useEffect, useRef, useState } from "react";
import { Button } from "../components/Button.jsx";
import Icon from "../components/Icon.jsx";
import Pill from "../components/Pill.jsx";
import { useToast } from "../lib/toastContext";
import ActivityForm from "./ActivityForm";
import { EMPTY_FORM, dayLabel, durationLabel } from "./helpers";

const DECIDED_TONE = { approved: "teal", rejected: "rose" };

// Yes and No counts with who voted which way, and how many haven't voted while it's open (FR-33)
function Votes({ proposal: p }) {
  return (
    <div className="prop__votes">
      <span className="vote-chip vote-chip--yes"><b>Yes {p.yes.length}</b>{p.yes.length > 0 && ` · ${p.yes.join(", ")}`}</span>
      <span className="vote-chip vote-chip--no"><b>No {p.no.length}</b>{p.no.length > 0 && ` · ${p.no.join(", ")}`}</span>
      {p.status === "open" && <span className="vote-chip">{p.notVoted} not voted yet</span>}
    </div>
  );
}

export default function Decisions({ tripId, days, destination, isOrganizer, proposeDay, onProposeDayUsed, onItineraryChanged, onOpenCount, version }) {
  const [proposals, setProposals] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(null);
  const lastRequest = useRef(0);
  const toast = useToast();

  // background = a live update: if it fails, keep what's on the screen.
  async function load({ background = false } = {}) {
    const request = ++lastRequest.current;
    try {
      const res = await fetch(`/api/trips/${tripId}/proposals`);
      const body = await res.json();
      if (request !== lastRequest.current) return; // a newer load has started
      if (!res.ok) {
        if (!background) setLoadError(body.error || "Couldn't load proposals. Please try again.");
        return;
      }
      setLoadError("");
      setProposals(body.proposals);
      onOpenCount?.(body.proposals.filter((p) => p.status === "open").length);
    } catch {
      if (!background) setLoadError("Couldn't load proposals. Check your connection and try again.");
    }
  }

  // Load on open and after a live update (FR-39). load() only sets state after the fetch
  // resolves, so this doesn't cascade renders; the rule can't see that through the async call.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load({ background: proposals !== null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, version]);

  // "Propose activity" pressed on the itinerary: open the form with that day
  useEffect(() => {
    if (proposeDay) {
      openForm(proposeDay);
      onProposeDayUsed();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposeDay]);

  function openForm(day) {
    setForm({ values: { ...EMPTY_FORM, day: day || days[days.length - 1] }, errors: {}, overlap: "" });
  }

  function updateField(field, value) {
    setForm((f) => ({ ...f, values: { ...f.values, [field]: value }, overlap: "" }));
  }

  async function submitProposal(confirmOverlap = false) {
    try {
      const res = await fetch(`/api/trips/${tripId}/proposals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form.values, confirmOverlap }),
      });
      const body = await res.json();
      if (res.ok) {
        setForm(null);
        toast(`Proposal created. Voting closes ${dayLabel(body.day)} at 00:00`);
        load();
      } else if (res.status === 400) {
        setForm((f) => ({ ...f, errors: body.errors || {} }));
      } else if (res.status === 409) {
        setForm((f) => ({ ...f, errors: {}, overlap: body.message }));
      } else {
        setForm((f) => ({ ...f, errors: { general: body.error || "Couldn't submit the proposal. Please try again." } }));
      }
    } catch {
      setForm((f) => ({ ...f, errors: { general: "Couldn't submit the proposal. Please try again." } }));
    }
  }

  async function post(url, data, successFallback) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const body = await res.json();
      toast(res.ok ? body.message || successFallback : body.error || "Something went wrong. Please try again.");
      return res.ok;
    } catch {
      toast("Something went wrong. Please try again.");
      return false;
    }
  }

  async function vote(proposal, value) {
    await post(`/api/proposals/${proposal.id}/vote`, { value }, "Vote recorded");
    load();
  }

  async function decide(proposal, decision) {
    const ok = await post(`/api/proposals/${proposal.id}/decide`, { decision }, "Decision saved");
    load();
    if (ok && decision === "approve") onItineraryChanged();
  }

  if (loadError) return <p className="alert" role="alert">{loadError}</p>;
  if (!proposals) return <p className="itin-loading">Loading proposals…</p>;

  const open = proposals.filter((p) => p.status === "open");
  const decided = proposals.filter((p) => p.status !== "open");

  return (
    <section>
      <div className="itin-head">
        <h2 className="itin-head__title">Proposed activities</h2>
        <Button onClick={() => openForm()}><Icon name="plus" size={16} strokeWidth={2} />Propose activity</Button>
      </div>
      <p className="itin-hint">
        Open proposals first, soonest deadline first. Voting closes at 00:00 on the activity's day; if the organizer
        hasn't decided by then, the votes decide.
      </p>

      {proposals.length === 0 ? (
        <div className="itin-empty">
          <p>No proposals yet. Got an idea? Propose it.</p>
        </div>
      ) : (
        <div className="prop-list">
          {open.map((p) => (
            <article key={p.id} className="prop">
              <div className="prop__top">
                <h3 className="prop__name">{p.name}</h3>
                <Pill tone="warn">Open · closes {dayLabel(p.day)} 00:00</Pill>
              </div>
              <div className="prop__meta">
                {dayLabel(p.day)} · {p.startTime} · {durationLabel(p.durationMin)}{p.place && ` · ${p.place}`}
              </div>
              {p.reason && <p className="prop__reason">“{p.reason}”</p>}
              {p.notes && <p className="prop__notes">{p.notes}</p>}
              <div className="prop__meta">Proposed by {p.proposedBy}</div>
              {p.overlapsWith.length > 0 && (
                <div className="prop__warn"><Icon name="warning" size={16} strokeWidth={2} />Overlaps with {p.overlapsWith.join(", ")}</div>
              )}

              <Votes proposal={p} />

              <div className="prop__actions">
                <div className="seg" role="group" aria-label={`Your vote on ${p.name}`}>
                  <button type="button" className="seg__btn" aria-pressed={p.myVote === "yes"} onClick={() => vote(p, "yes")}>Yes</button>
                  <button type="button" className="seg__btn" aria-pressed={p.myVote === "no"} onClick={() => vote(p, "no")}>No</button>
                </div>
                {p.myVote && <span className="prop__mine">You voted {p.myVote === "yes" ? "Yes" : "No"}. You can change it.</span>}
                {isOrganizer && (
                  <span className="prop__decide">
                    <Button variant="teal" size="sm" onClick={() => decide(p, "approve")}>Approve</Button>
                    <Button variant="coral" size="sm" onClick={() => decide(p, "reject")}>Reject</Button>
                  </span>
                )}
              </div>
            </article>
          ))}

          {decided.length > 0 && <div className="mono-label prop-decided-label">Decided</div>}
          {decided.map((p) => (
            <article key={p.id} className="prop prop--decided">
              <div className="prop__decided-body">
                <div className="prop__name-sm">{p.name}</div>
                <div className="prop__meta">{dayLabel(p.day)} · {p.startTime} · {durationLabel(p.durationMin)}{p.place && ` · ${p.place}`}</div>
                <div className="prop__meta">Proposed by {p.proposedBy}</div>
                <Votes proposal={p} />
              </div>
              <Pill tone={DECIDED_TONE[p.status.split("_")[0]]}>{p.statusLabel}</Pill>
            </article>
          ))}
        </div>
      )}

      {form && (
        <ActivityForm
          form={form}
          days={days}
          title="Propose an activity"
          submitLabel="Submit proposal"
          near={destination}
          showReason
          note={form.values.day ? `Voting closes ${dayLabel(form.values.day)} at 00:00.` : ""}
          onChange={updateField}
          onSave={() => submitProposal(false)}
          onSaveAnyway={() => submitProposal(true)}
          onCancel={() => setForm(null)}
        />
      )}
    </section>
  );
}
