// Jana — Itinerary tab of the trip page (UC-13 to UC-16)
// One tab per trip day and that day's activities.
// The organizer adds, edits, moves and deletes activities; participants propose them.
// Restyled from Trip.dc.html; the state, fetch and error handling are Jana's.
// Changes for the merge: the trip page now owns the header and tabs, real login
// replaces the "Viewing as" picker and x-user headers, messages are toasts, and
// Delete uses a styled confirm dialog instead of window.confirm.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../components/Button.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import Icon from "../components/Icon.jsx";
import { useToast } from "../lib/toastContext";
import ActivityForm from "./ActivityForm";
import { EMPTY_FORM, dayLabel, durationLabel, endTime, linkList, shortLink } from "./helpers";
import "./Itinerary.css";

// Leaflet is big, so the map loads only when a day has pins (FR-24)
const DayMap = lazy(() => import("./DayMap.jsx"));

export default function Itinerary({ tripId, isOrganizer, onPropose, version }) {
  const [data, setData] = useState(null);          // { trip, days, activities }
  const [loadError, setLoadError] = useState("");
  const [selectedDay, setSelectedDay] = useState("");
  const [form, setForm] = useState(null);           // null = form closed
  const [pendingDelete, setPendingDelete] = useState(null);
  const lastRequest = useRef(0);
  const toast = useToast();

  // background = a live update: if it fails, keep what's on the screen.
  async function load({ background = false } = {}) {
    const request = ++lastRequest.current;
    try {
      const res = await fetch(`/api/trips/${tripId}/itinerary`);
      const body = await res.json();
      if (request !== lastRequest.current) return; // a newer load has started
      if (!res.ok) {
        if (!background) setLoadError(body.error || "Couldn't load the itinerary. Please try again.");
        return;
      }
      setLoadError("");
      setData(body);
      const today = new Date().toISOString().slice(0, 10);
      setSelectedDay((current) =>
        current || (body.days.includes(today) ? today : body.days[0])
      );
    } catch {
      if (!background) setLoadError("Couldn't load the itinerary. Check your connection and try again.");
    }
  }

  // Load on open and after a live update (FR-30). load() only sets state after the fetch
  // resolves, so this doesn't cascade renders; the rule can't see that through the async call.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load({ background: data !== null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, version]);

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
        lat: activity.lat ?? null,
        lng: activity.lng ?? null,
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form.values, confirmOverlap }),
      });
      const body = res.status === 204 ? {} : await res.json();

      if (res.ok) {
        const day = form.values.day;
        setForm(null);
        toast(isAdd ? "Activity added" : "Activity updated");
        setSelectedDay(day);
        load();
      } else if (res.status === 400) {
        setForm((f) => ({ ...f, errors: body.errors || {} }));
      } else if (res.status === 409) {
        setForm((f) => ({ ...f, errors: {}, overlap: body.message }));
      } else if (res.status === 404) {
        setForm(null);
        toast(body.error);
        load();
      } else {
        setForm((f) => ({ ...f, errors: { general: body.error || "Couldn't save the activity. Please try again." } }));
      }
    } catch {
      setForm((f) => ({ ...f, errors: { general: "Couldn't save the activity. Please try again." } }));
    }
  }

  async function deleteActivity(activity) {
    setPendingDelete(null);
    try {
      const res = await fetch(`/api/activities/${activity.id}`, { method: "DELETE" });
      if (res.status === 204) toast("Activity deleted");
      else {
        const body = await res.json();
        toast(body.error || "Couldn't delete the activity. Please try again.");
      }
    } catch {
      toast("Couldn't delete the activity. Please try again.");
    }
    load();
  }

  // The day's activities with a map location, numbered in time order like the list
  const pins = useMemo(() => {
    const day = (data?.activities || []).filter((a) => a.day === selectedDay && a.lat != null && a.lng != null);
    return day.map((a, i) => ({ id: a.id, n: i + 1, name: a.name, startTime: a.startTime, place: a.place, lat: a.lat, lng: a.lng }));
  }, [data, selectedDay]);
  const pinNumber = new Map(pins.map((p) => [p.id, p.n]));

  if (loadError) return <p className="alert" role="alert">{loadError}</p>;
  if (!data) return <p className="itin-loading">Loading itinerary…</p>;

  const dayActivities = data.activities.filter((a) => a.day === selectedDay);
  const addButton = isOrganizer
    ? <Button onClick={openAddForm}><Icon name="plus" size={16} strokeWidth={2} />Add activity</Button>
    : <Button onClick={() => onPropose(selectedDay)}><Icon name="plus" size={16} strokeWidth={2} />Propose activity</Button>;

  return (
    <>
      {/* One tab per trip day (FR-20) */}
      <div className="itin-days" role="tablist" aria-label="Trip days">
        {data.days.map((day, i) => (
          <button
            key={day}
            type="button"
            role="tab"
            id={`day-${day}`}
            aria-selected={day === selectedDay}
            aria-controls={day === selectedDay ? "day-panel" : undefined}
            className={day === selectedDay ? "itin-day itin-day--active" : "itin-day"}
            onClick={() => setSelectedDay(day)}
          >
            <span className="itin-day__n">DAY {i + 1}</span>
            {dayLabel(day)}
          </button>
        ))}
      </div>

      <section id="day-panel" role="tabpanel" aria-labelledby={`day-${selectedDay}`}>
        <div className="itin-head">
          <h2 className="itin-head__title">{dayLabel(selectedDay)}</h2>
          {dayActivities.length > 0 && addButton}
        </div>
        {!isOrganizer && dayActivities.length > 0 && (
          <p className="itin-hint">Your idea goes to Decisions for the group to vote on.</p>
        )}

        {pins.length > 0 && (
          <Suspense fallback={<div className="day-map" aria-hidden="true" />}>
            <DayMap pins={pins} label={`Map of ${dayLabel(selectedDay)}: ${pins.length} ${pins.length === 1 ? "place" : "places"}`} />
          </Suspense>
        )}

        {/* The day's activities in time order (FR-21) */}
        {dayActivities.length === 0 ? (
          <div className="itin-empty">
            <p>Nothing planned for this day yet.</p>
            {addButton}
          </div>
        ) : (
          <ol className="itin-list">
            {dayActivities.map((a) => {
              const clash = a.overlapsWith.length > 0;
              return (
                <li key={a.id} className={clash ? "act act--clash" : "act"}>
                  <div className="act__time">
                    <div className="act__start">{a.startTime}</div>
                    <div className="act__end">–{endTime(a.startTime, a.durationMin)}</div>
                  </div>
                  <div className="act__body">
                    <div className="act__name">{a.name}</div>
                    <div className="act__meta">
                      <span>{durationLabel(a.durationMin)}</span>
                      {a.place && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="act__place">
                            {pinNumber.has(a.id)
                              ? <span className="act__pin" title="Number on the map">{pinNumber.get(a.id)}</span>
                              : <Icon name="pin" size={14} strokeWidth={2} />}
                            <span>{a.place}</span>
                          </span>
                        </>
                      )}
                    </div>
                    {a.notes && <p className="act__notes">{a.notes}</p>}
                    {linkList(a.links).map((link) => (
                      <a key={link} className="act__link" href={link} target="_blank" rel="noreferrer">{shortLink(link)}</a>
                    ))}
                    {a.proposedBy && (
                      <span className="act__chip"><Icon name="check" size={12} strokeWidth={2.4} />Proposed by {a.proposedBy}</span>
                    )}
                    {/* Overlap warning visible to everyone (FR-26): icon and text, not colour alone */}
                    {clash && (
                      <div className="act__warn">
                        <Icon name="warning" size={16} strokeWidth={2} />
                        Overlaps with {a.overlapsWith.join(", ")}
                      </div>
                    )}
                  </div>
                  {isOrganizer && (
                    <div className="act__actions">
                      <button type="button" className="icon-btn" onClick={() => openEditForm(a)} aria-label={`Edit ${a.name}`}>
                        <Icon name="pencil" size={16} strokeWidth={2} />
                      </button>
                      <button type="button" className="icon-btn icon-btn--danger" onClick={() => setPendingDelete(a)} aria-label={`Delete ${a.name}`}>
                        <Icon name="trash" size={16} strokeWidth={2} />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {form && (
        <ActivityForm
          form={form}
          days={data.days}
          title={form.mode === "add" ? "Add activity" : "Edit activity"}
          near={data.trip.destination}
          onChange={updateField}
          onSave={() => saveActivity(false)}
          onSaveAnyway={() => saveActivity(true)}
          onCancel={() => setForm(null)}
        />
      )}
      {pendingDelete && (
        <ConfirmDialog
          title={`Delete ${pendingDelete.name}?`}
          confirmLabel="Delete activity"
          onConfirm={() => deleteActivity(pendingDelete)}
          onCancel={() => setPendingDelete(null)}
        >
          It will be removed from {dayLabel(pendingDelete.day)} for everyone. This can't be undone.
        </ConfirmDialog>
      )}
    </>
  );
}
