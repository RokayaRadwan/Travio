// Jana — Itinerary page (UC-13 to UC-16)
// Shows one tab per trip day and that day's activities.
// The organizer can add, edit, move and delete activities.
import { useEffect, useState } from "react";
import "./Itinerary.css";

const EMPTY_FORM = { name: "", day: "", startTime: "", durationMin: "", place: "", notes: "", links: "" };

// "2026-11-14" -> "Sat 14 Nov"
function dayLabel(day) {
  return new Date(day + "T00:00:00Z").toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
  });
}

// 90 -> "1 h 30 min"
function durationLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} h`;
  return `${m} min`;
}

export default function Itinerary({ tripId, onBack }) {
  const [data, setData] = useState(null);          // { trip, days, activities }
  const [loadError, setLoadError] = useState("");
  const [selectedDay, setSelectedDay] = useState("");
  // Temporary stand-in for login: choose the role to test with (replaced by Fouad's login later)
  const [role, setRole] = useState("organizer");
  const [form, setForm] = useState(null);           // null = form closed
  const [message, setMessage] = useState("");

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
        headers: { "Content-Type": "application/json", "x-role": role },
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
      const res = await fetch(`/api/activities/${activity.id}`, {
        method: "DELETE",
        headers: { "x-role": role },
      });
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

  if (loadError) {
    return (
      <main className="itin">
        <button className="itin-link" onClick={onBack}>← My trips</button>
        <p className="itin-error">{loadError}</p>
      </main>
    );
  }
  if (!data) return <main className="itin"><p>Loading itinerary…</p></main>;

  const isOrganizer = role === "organizer";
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
          <select value={role} onChange={(e) => { setRole(e.target.value); setForm(null); }}>
            <option value="organizer">Organizer</option>
            <option value="participant">Participant</option>
          </select>
        </label>
      </header>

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
          {isOrganizer && !form && (
            <button className="itin-primary" onClick={openAddForm}>+ Add activity</button>
          )}
        </div>

        {form && (
          <ActivityForm
            form={form}
            days={data.days}
            onChange={updateField}
            onSave={() => saveActivity(false)}
            onSaveAnyway={() => saveActivity(true)}
            onCancel={() => setForm(null)}
          />
        )}

        {/* The day's activities in time order (FR-21) */}
        {dayActivities.length === 0 ? (
          <div className="itin-empty">
            <p>No activities planned yet.</p>
            {!isOrganizer && <p className="itin-muted">Proposing activities is coming soon.</p>}
          </div>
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
    </main>
  );
}

// The Add / Edit activity form (FR-24, FR-25, FR-27, FR-28)
function ActivityForm({ form, days, onChange, onSave, onSaveAnyway, onCancel }) {
  const { values, errors } = form;
  const field = (name) => ({
    id: `act-${name}`,
    value: values[name],
    onChange: (e) => onChange(name, e.target.value),
  });

  return (
    <form
      className="itin-form"
      onSubmit={(e) => { e.preventDefault(); onSave(); }}
      noValidate
    >
      <h3>{form.mode === "add" ? "Add activity" : "Edit activity"}</h3>

      <label htmlFor="act-name">Name *</label>
      <input {...field("name")} maxLength={100} placeholder="e.g. Qaitbay Citadel" />
      {errors.name && <p className="itin-field-error">{errors.name}</p>}

      <div className="itin-row">
        <div>
          <label htmlFor="act-day">Day *</label>
          <select {...field("day")}>
            {days.map((d, i) => <option key={d} value={d}>Day {i + 1} · {dayLabel(d)}</option>)}
          </select>
          {errors.day && <p className="itin-field-error">{errors.day}</p>}
        </div>
        <div>
          <label htmlFor="act-startTime">Start time *</label>
          <input type="time" {...field("startTime")} />
          {errors.startTime && <p className="itin-field-error">{errors.startTime}</p>}
        </div>
        <div>
          <label htmlFor="act-durationMin">Duration (minutes) *</label>
          <input type="number" min="5" max="1440" step="5" {...field("durationMin")} placeholder="e.g. 90" />
          {errors.durationMin && <p className="itin-field-error">{errors.durationMin}</p>}
        </div>
      </div>

      <label htmlFor="act-place">Place</label>
      <input {...field("place")} placeholder="e.g. Qaitbay Citadel, Alexandria" />
      {errors.place && <p className="itin-field-error">{errors.place}</p>}

      <label htmlFor="act-notes">Notes</label>
      <textarea {...field("notes")} rows={2} maxLength={1000} />
      {errors.notes && <p className="itin-field-error">{errors.notes}</p>}

      <label htmlFor="act-links">Links (one per line)</label>
      <textarea {...field("links")} rows={2} placeholder="https://…" />
      {errors.links && <p className="itin-field-error">{errors.links}</p>}

      {errors.general && <p className="itin-error">{errors.general}</p>}

      {form.overlap ? (
        <div className="itin-warning itin-overlap-box">
          <p>⚠ {form.overlap}</p>
          <button type="button" className="itin-primary" onClick={onSaveAnyway}>Save anyway</button>
          <button type="button" onClick={() => document.getElementById("act-startTime").focus()}>
            Change time
          </button>
        </div>
      ) : (
        <div className="itin-form-buttons">
          <button type="submit" className="itin-primary">Save</button>
          <button type="button" onClick={onCancel}>Cancel</button>
        </div>
      )}
    </form>
  );
}