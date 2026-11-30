// Jana — Trip page with the Itinerary and Decisions tabs (UC-13 to UC-16, UC-18 to UC-20)
// Itinerary: one tab per trip day and that day's activities.
// The organizer adds, edits, moves and deletes activities; participants propose them.
import { useEffect, useState } from "react";
import ActivityForm, { EMPTY_FORM, dayLabel, durationLabel } from "./ActivityForm";
import Decisions from "./Decisions";
import "./Itinerary.css";

export default function Itinerary({ tripId, onBack }) {
  const [data, setData] = useState(null);          // { trip, days, activities }
  const [loadError, setLoadError] = useState("");
  const [selectedDay, setSelectedDay] = useState("");
  const [tab, setTab] = useState("itinerary");     // "itinerary" or "decisions"
  // Temporary stand-in for login: pick which demo member you are (replaced by Fouad's login later)
  const [members, setMembers] = useState([]);
  const [viewerName, setViewerName] = useState("Omar");
  const [form, setForm] = useState(null);           // null = form closed
  const [message, setMessage] = useState("");
  const [proposeDay, setProposeDay] = useState(null);

  const viewer = members.find((m) => m.name === viewerName) || { name: viewerName, role: "participant" };
  const headers = { "x-user": viewer.name, "x-role": viewer.role };

  async function load(dayToShow) {
    try {
      const res = await fetch(`/api/trips/${tripId}/itinerary`);
      const body = await res.json();
      if (!res.ok) {
        setLoadError(body.error || "Couldn't load the itinerary. Please try again.");
        return;
      }
      setData(body);
      const today = new Date().toISOString().slice(0, 10);
      setSelectedDay((current) =>
        dayToShow || current || (body.days.includes(today) ? today : body.days[0])
      );
    } catch {
      setLoadError("Couldn't load the itinerary. Check your connection and try again.");
    }
  }

  useEffect(() => {
    load();
    fetch("/api/demo-members").then((res) => res.json()).then(setMembers).catch(() => {});
  }, [tripId]);

  // Hide the confirmation message after 4 seconds
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  function openAddForm() {
    setForm({ mode: "add", values: { ...EMPTY_FORM, day: selectedDay }, errors: {}, overlap: "" });
  }

  function openEditForm(activity) {
    setForm({
      mode: "edit",
      id: activity.id,
      values: {
        ...EMPTY_FORM,
        name: activity.name,
        day: activity.day,
        startTime: activity.startTime,
        durationMin: String(activity.durationMin),
        place: activity.place || "",
        notes: activity.notes || "",
        links: activity.links || "",
      },
      errors: {},
      overlap: "",
    });
  }

  function updateField(field, value) {
    setForm((f) => ({ ...f, values: { ...f.values, [field]: value }, overlap: "" }));
  }

  async function saveActivity(confirmOverlap = false) {
    const isAdd = form.mode === "add";
    const url = isAdd ? `/api/trips/${tripId}/activities` : `/api/activities/${form.id}`;
    try {
      const res = await fetch(url, {
        method: isAdd ? "POST" : "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ ...form.values, confirmOverlap }),
      });
      const body = res.status === 204 ? {} : await res.json();

      if (res.ok) {
        const day = form.values.day;
        setForm(null);
        setMessage(isAdd ? "Activity added" : "Activity updated");
        load(day);
      } else if (res.status === 400) {
        setForm((f) => ({ ...f, errors: body.errors || {} }));
      } else if (res.status === 409) {
        setForm((f) => ({ ...f, errors: {}, overlap: body.message }));
      } else if (res.status === 404) {
        setForm(null);
        setMessage(body.error);
        load();
      } else {
        setForm((f) => ({ ...f, errors: { general: body.error || "Couldn't save the activity. Please try again." } }));
      }
    } catch {
      setForm((f) => ({ ...f, errors: { general: "Couldn't save the activity. Please try again." } }));
    }
  }

  async function deleteActivity(activity) {
    if (!window.confirm(`Delete ${activity.name}? This can't be undone.`)) return;
    try {
      const res = await fetch(`/api/activities/${activity.id}`, { method: "DELETE", headers });
      if (res.status === 204) setMessage("Activity deleted");
      else {
        const body = await res.json();
        setMessage(body.error || "Couldn't delete the activity. Please try again.");
      }
    } catch {
      setMessage("Couldn't delete the activity. Please try again.");
    }
    load();
  }

  function proposeFor(day) {
    setProposeDay(day);
    setTab("decisions");
  }

  if (loadError) {
    return (
      <main className="itin">
        <button className="itin-link" onClick={onBack}>← My trips</button>
        <p className="itin-error">{loadError}</p>
      </main>
    );
  }
  if (!data) return <main className="itin"><p>Loading itinerary…</p></main>;

  const isOrganizer = viewer.role === "organizer";
  const dayActivities = data.activities.filter((a) => a.day === selectedDay);

  return (
    <main className="itin">
      <button className="itin-link" onClick={onBack}>← My trips</button>

      <header className="itin-header">
        <div>
          <h1>{data.trip.name}</h1>
          <p className="itin-muted">
            {data.trip.destination} · {dayLabel(data.days[0])} – {dayLabel(data.days[data.days.length - 1])}
          </p>
        </div>
        <label className="itin-role">
          Viewing as
          <select value={viewerName} onChange={(e) => { setViewerName(e.target.value); setForm(null); }}>
            {members.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name} ({m.role === "organizer" ? "Organizer" : "Participant"})
              </option>
            ))}
          </select>
        </label>
      </header>

      {/* Trip tabs */}
      <nav className="itin-tabs" aria-label="Trip sections">
        <button className={tab === "itinerary" ? "itin-tab active" : "itin-tab"} onClick={() => setTab("itinerary")}>
          Itinerary
        </button>
        <button className={tab === "decisions" ? "itin-tab active" : "itin-tab"} onClick={() => setTab("decisions")}>
          Decisions
        </button>
      </nav>

      {tab === "decisions" ? (
        <Decisions
          tripId={tripId}
          days={data.days}
          viewer={viewer}
          headers={headers}
          proposeDay={proposeDay}
          onProposeDayUsed={() => setProposeDay(null)}
          onItineraryChanged={() => load()}
        />
      ) : (
        <>
          {/* One tab per trip day (FR-20) */}
          <nav className="itin-days" aria-label="Trip days">
            {data.days.map((day, i) => (
              <button
                key={day}
                className={day === selectedDay ? "itin-day active" : "itin-day"}
                onClick={() => { setSelectedDay(day); setForm(null); }}
              >
                Day {i + 1} · {dayLabel(day)}
              </button>
            ))}
          </nav>

          {message && <p className="itin-message" role="status">{message}</p>}

          <section className="itin-day-panel">
            <div className="itin-day-title">
              <h2>{dayLabel(selectedDay)}</h2>
              {!form && (isOrganizer
                ? <button className="itin-primary" onClick={openAddForm}>+ Add activity</button>
                : <button className="itin-primary" onClick={() => proposeFor(selectedDay)}>+ Propose activity</button>
              )}
            </div>

            {form && (
              <ActivityForm
                form={form}
                days={data.days}
                title={form.mode === "add" ? "Add activity" : "Edit activity"}
                onChange={updateField}
                onSave={() => saveActivity(false)}
                onSaveAnyway={() => saveActivity(true)}
                onCancel={() => setForm(null)}
              />
            )}

            {/* The day's activities in time order (FR-21) */}
            {dayActivities.length === 0 ? (
              <div className="itin-empty"><p>No activities planned yet.</p></div>
            ) : (
              <ul className="itin-list">
                {dayActivities.map((a) => (
                  <li key={a.id} className="itin-item">
                    <div className="itin-time">{a.startTime}</div>
                    <div className="itin-body">
                      <strong>{a.name}</strong>
                      <span className="itin-muted"> · {durationLabel(a.durationMin)}</span>
                      {a.place && <div className="itin-muted">📍 {a.place}</div>}
                      {a.notes && <div>{a.notes}</div>}
                      {a.links && a.links.split("\n").map((link) => (
                        <div key={link}><a href={link} target="_blank" rel="noreferrer">{link}</a></div>
                      ))}
                      {a.proposedBy && <div className="itin-muted">Proposed by {a.proposedBy}</div>}
                      {/* Overlap warning visible to everyone (FR-26): icon and text, not colour alone */}
                      {a.overlapsWith.length > 0 && (
                        <div className="itin-warning">⚠ Overlaps with {a.overlapsWith.join(", ")}</div>
                      )}
                    </div>
                    {isOrganizer && (
                      <div className="itin-actions">
                        <button onClick={() => openEditForm(a)}>Edit</button>
                        <button className="itin-danger" onClick={() => deleteActivity(a)}>Delete</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}