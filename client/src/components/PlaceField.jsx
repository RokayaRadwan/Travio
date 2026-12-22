// Place of an activity, with a search while typing (FR-24). Picking a result
// also sets its map location, so the activity gets a pin on the day's map;
// typing anything else keeps the text and drops the pin. A combobox, like
// DestinationField: arrow keys move, Enter picks, Escape closes.
// Results come from GET /api/places (OpenStreetMap), so it waits until typing
// pauses, and the trip's destination (near) puts places there first.
import { useEffect, useId, useRef, useState } from "react";
import Field from "./Field.jsx";
import Icon from "./Icon.jsx";
import "./DestinationField.css";

const PAUSE_MS = 450;

export default function PlaceField({ id, value, pinned, near, error, onType, onPick }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [places, setPlaces] = useState([]);
  const [status, setStatus] = useState(""); // "", "Searching…", "No places found", or an error
  const [active, setActive] = useState(-1);
  const timer = useRef(null);
  const request = useRef(null);

  // Stop a pending search if the form closes
  useEffect(() => () => { clearTimeout(timer.current); request.current?.abort(); }, []);

  function search(text) {
    clearTimeout(timer.current);
    request.current?.abort();
    setActive(-1);
    if (text.trim().length < 2) { setPlaces([]); setStatus(""); return; }
    setStatus("Searching…");
    timer.current = setTimeout(async () => {
      const controller = new AbortController();
      request.current = controller;
      try {
        const res = await fetch(`/api/places?${new URLSearchParams({ q: text.trim(), near: near || "" })}`, { signal: controller.signal });
        const body = await res.json();
        if (!res.ok) { setPlaces([]); setStatus(body.error || "Place search isn't available right now."); return; }
        setPlaces(body.places);
        setStatus(body.places.length ? "" : "No places found. You can keep what you typed.");
      } catch (err) {
        if (err.name === "AbortError") return;
        setPlaces([]);
        setStatus("Place search isn't available right now. You can still type the place.");
      }
    }, PAUSE_MS);
  }

  function pick(place) {
    onPick({ place: place.label, lat: place.lat, lng: place.lng });
    setOpen(false);
    setPlaces([]);
    setStatus("");
    setActive(-1);
  }

  const showList = open && places.length > 0;
  const showStatus = open && status && !showList;

  function onKeyDown(e) {
    if (e.key === "ArrowDown" && places.length) {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(i + 1, places.length - 1));
    } else if (e.key === "ArrowUp" && showList) {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && showList && active >= 0) {
      e.preventDefault(); // pick the place, don't submit the form
      pick(places[active]);
    } else if (e.key === "Escape" && (showList || showStatus)) {
      e.preventDefault(); // close the list, not the dialog around it
      e.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div className="dest">
      <Field id={id} label="Place" value={value} error={error} placeholder="Search, e.g. Qaitbay Citadel" maxLength={200}
        hint={pinned ? "Pinned on the day's map" : value ? "Pick a suggestion to pin it on the day's map" : undefined}
        icon={<Icon name="pin" size={18} strokeWidth={2} />}
        role="combobox" aria-autocomplete="list" aria-expanded={showList} aria-controls={listId}
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined} autoComplete="off"
        onChange={(e) => { onType(e.target.value); setOpen(true); search(e.target.value); }}
        onKeyDown={onKeyDown} onBlur={() => setOpen(false)} />
      <ul id={listId} role="listbox" aria-label="Places found" className="dest__list" hidden={!showList}>
        {places.map((place, i) => (
          <li key={`${place.label}-${i}`} id={`${listId}-${i}`} role="option" aria-selected={i === active}
            className={`dest__option${i === active ? " dest__option--active" : ""}`}
            // mousedown, not click: picks before the input's blur closes the list
            onMouseDown={(e) => { e.preventDefault(); pick(place); }}>
            <Icon name="pin" size={16} strokeWidth={2} />
            <span className="dest__text">
              <span>{place.label}</span>
              <span className="dest__sub">{place.address}</span>
            </span>
          </li>
        ))}
      </ul>
      {/* Always in the page, so screen readers hear "Searching…" and "No places found" */}
      <p className="dest__status" role="status">{showStatus ? status : ""}</p>
    </div>
  );
}
