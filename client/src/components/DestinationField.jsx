// Destination with suggestions while typing (UC-08 destination search). A combobox:
// arrow keys move through the list, Enter picks, Escape closes; any typed place is kept.
import { useId, useState } from "react";
import { searchDestinations } from "../lib/destinations";
import Field from "./Field.jsx";
import Icon from "./Icon.jsx";
import "./DestinationField.css";

export default function DestinationField({ id, label = "Destination *", value, onChange, error, placeholder = "Alexandria, Egypt" }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = open ? searchDestinations(value).filter((place) => place !== value) : [];
  const showing = matches.length > 0;

  function pick(place) {
    onChange(place);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp" && showing) {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && showing && active >= 0) {
      e.preventDefault(); // pick the place, don't submit the form
      pick(matches[active]);
    } else if (e.key === "Escape" && showing) {
      e.preventDefault(); // close the list, not the dialog around it
      e.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div className="dest">
      <Field id={id} label={label} placeholder={placeholder} value={value} error={error} required
        icon={<Icon name="pin" size={18} strokeWidth={2} />}
        role="combobox" aria-autocomplete="list" aria-expanded={showing} aria-controls={listId}
        aria-activedescendant={showing && active >= 0 ? `${listId}-${active}` : undefined} autoComplete="off"
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
        onKeyDown={onKeyDown} onBlur={() => setOpen(false)} />
      {showing && (
        <ul id={listId} role="listbox" aria-label="Suggested destinations" className="dest__list">
          {matches.map((place, i) => (
            <li key={place} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              className={`dest__option${i === active ? " dest__option--active" : ""}`}
              // mousedown, not click: picks before the input's blur closes the list
              onMouseDown={(e) => { e.preventDefault(); pick(place); }}>
              <Icon name="pin" size={16} strokeWidth={2} />
              <span>{place}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
