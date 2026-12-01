// Jana — shared form for adding/editing an activity and for proposing one
// (FR-24, FR-25, FR-27, FR-28, FR-32), plus small date/time helpers.

export const EMPTY_FORM = {
  name: "", day: "", startTime: "", durationMin: "", place: "", notes: "", links: "", reason: "",
};

// "2026-11-14" -> "Sat 14 Nov"
export function dayLabel(day) {
  return new Date(day + "T00:00:00Z").toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
  });
}

// 90 -> "1 h 30 min"
export function durationLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} h`;
  return `${m} min`;
}

export default function ActivityForm({
  form, days, title, submitLabel = "Save", showReason = false, note,
  onChange, onSave, onSaveAnyway, onCancel,
}) {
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
      <h3>{title}</h3>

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

      {showReason && (
        <>
          <label htmlFor="act-reason">Why should the group do this?</label>
          <textarea {...field("reason")} rows={2} maxLength={500} />
          {errors.reason && <p className="itin-field-error">{errors.reason}</p>}
        </>
      )}

      {note && <p className="itin-muted">{note}</p>}
      {errors.general && <p className="itin-error">{errors.general}</p>}

      {form.overlap ? (
        <div className="itin-warning itin-overlap-box">
          <p>⚠ {form.overlap}</p>
          <button type="button" className="itin-primary" onClick={onSaveAnyway}>Continue anyway</button>
          <button type="button" onClick={() => document.getElementById("act-startTime").focus()}>
            Change time
          </button>
        </div>
      ) : (
        <div className="itin-form-buttons">
          <button type="submit" className="itin-primary">{submitLabel}</button>
          <button type="button" onClick={onCancel}>Cancel</button>
        </div>
      )}
    </form>
  );
}