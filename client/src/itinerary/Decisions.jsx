// Jana — Decisions tab: propose activities, vote, and decide (UC-18 to UC-20)
import { useEffect, useState } from "react";
import ActivityForm, { EMPTY_FORM, dayLabel, durationLabel } from "./ActivityForm";

export default function Decisions({ tripId, days, viewer, headers, proposeDay, onProposeDayUsed, onItineraryChanged }) {
  const [proposals, setProposals] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const res = await fetch(`/api/trips/${tripId}/proposals`, { headers });
      const body = await res.json();
      if (!res.ok) return setLoadError(body.error || "Couldn't load proposals. Please try again.");
      setLoadError("");
      setProposals(body.proposals);
    } catch {
      setLoadError("Couldn't load proposals. Check your connection and try again.");
    }
  }

  // Reload when the trip or the person viewing changes (their own vote is highlighted)
  useEffect(() => {
    load();
  }, [tripId, viewer.name]);

  // "Propose activity" pressed on the itinerary: open the form with that day
  useEffect(() => {
    if (proposeDay) {
      openForm(proposeDay);
      onProposeDayUsed();
    }
  }, [proposeDay]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);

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
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ ...form.values, confirmOverlap }),
      });
      const body = await res.json();
      if (res.ok) {
        setForm(null);
        setMessage(`Proposal created. Voting closes ${dayLabel(body.day)} at 00:00`);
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
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const body = await res.json();
      setMessage(res.ok ? body.message || successFallback : body.error || "Something went wrong. Please try again.");
      return res.ok;
    } catch {
      setMessage("Something went wrong. Please try again.");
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

  if (loadError) return <p className="itin-error">{loadError}</p>;
  if (!proposals) return <p>Loading proposals…</p>;

  const isOrganizer = viewer.role === "organizer";

  return (
    <section className="itin-day-panel">
      <div className="itin-day-title">
        <h2>Proposed activities</h2>
        {!form && <button className="itin-primary" onClick={() => openForm()}>+ Propose activity</button>}
      </div>

      {message && <p className="itin-message" role="status">{message}</p>}

      {form && (
        <ActivityForm
          form={form}
          days={days}
          title="Propose an activity"
          submitLabel="Submit proposal"
          showReason
          note={form.values.day ? `Voting closes ${dayLabel(form.values.day)} at 00:00.` : ""}
          onChange={updateField}
          onSave={() => submitProposal(false)}
          onSaveAnyway={() => submitProposal(true)}
          onCancel={() => setForm(null)}
        />
      )}

      {proposals.length === 0 ? (
        <div className="itin-empty"><p>No proposals yet.</p></div>
      ) : (
        <ul className="itin-list">
          {proposals.map((p) => {
            const open = p.status === "open";
            return (
              <li key={p.id} className="itin-item itin-proposal">
                <div className="itin-body">
                  <div className="itin-proposal-top">
                    <strong>{p.name}</strong>
                    <span className={`itin-status itin-status-${p.status.split("_")[0]}`}>{p.statusLabel}</span>
                  </div>
                  <div className="itin-muted">
                    {dayLabel(p.day)} · {p.startTime} · {durationLabel(p.durationMin)}
                    {p.place && <> · 📍 {p.place}</>}
                  </div>
                  {p.reason && <div>“{p.reason}”</div>}
                  {p.notes && <div>{p.notes}</div>}
                  <div className="itin-muted">Proposed by {p.proposedBy}</div>
                  {open && <div className="itin-muted">Voting closes {dayLabel(p.day)} at 00:00</div>}
                  {p.overlapsWith.length > 0 && (
                    <div className="itin-warning">⚠ Overlaps with {p.overlapsWith.join(", ")}</div>
                  )}

                  {/* Votes with names (FR-33) */}
                  <div className="itin-votes">
                    <span>👍 Yes: {p.yes.length}{p.yes.length > 0 && ` (${p.yes.join(", ")})`}</span>
                    <span>👎 No: {p.no.length}{p.no.length > 0 && ` (${p.no.join(", ")})`}</span>
                    {open && <span className="itin-muted">{p.notVoted} not voted yet</span>}
                  </div>

                  {open && (
                    <div className="itin-actions itin-vote-buttons">
                      <button
                        className={p.myVote === "yes" ? "itin-primary" : ""}
                        aria-pressed={p.myVote === "yes"}
                        onClick={() => vote(p, "yes")}
                      >
                        Yes
                      </button>
                      <button
                        className={p.myVote === "no" ? "itin-primary" : ""}
                        aria-pressed={p.myVote === "no"}
                        onClick={() => vote(p, "no")}
                      >
                        No
                      </button>
                      {isOrganizer && (
                        <>
                          <button className="itin-approve" onClick={() => decide(p, "approve")}>Approve</button>
                          <button className="itin-danger" onClick={() => decide(p, "reject")}>Reject</button>
                        </>
                      )}
                    </div>
                  )}
                  {open && p.myVote && <div className="itin-muted">Your vote: {p.myVote === "yes" ? "Yes" : "No"} (you can change it)</div>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}