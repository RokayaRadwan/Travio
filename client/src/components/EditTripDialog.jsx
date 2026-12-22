// UC-11 Edit trip details (organizer only, FR-16).
import { useId, useState } from "react";
import { api } from "../api";
import { Button } from "./Button.jsx";
import Dialog, { DialogHeader } from "./Dialog.jsx";
import Field from "./Field.jsx";
import Icon from "./Icon.jsx";
import { dayLabel } from "../itinerary/helpers";

const toDateInput = (iso) => (iso ? String(iso).slice(0, 10) : "");

export default function EditTripDialog({ trip, onSaved, onClose }) {
  const titleId = useId();
  const [form, setForm] = useState({
    name: trip.name || "",
    destination: trip.destination || "",
    startDate: toDateInput(trip.startDate),
    endDate: toDateInput(trip.endDate),
    description: trip.description || "",
  });
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);
  // Activities and open proposals on days the new dates leave out (UC-11). Saving
  // again deletes them; changing the dates asks the server again.
  const [outside, setOutside] = useState(null);

  const update = (key) => (e) => {
    setForm({ ...form, [key]: e.target.value });
    if (key === "startDate" || key === "endDate") setOutside(null);
  };

  async function save(e) {
    e.preventDefault();
    setError("");
    setFields({});
    setBusy(true);
    try {
      const body = { ...form, deleteOutside: Boolean(outside) };
      const { trip: updated, deleted } = await api(`/trips/${trip.id}`, { method: "PUT", body });
      onSaved(updated, deleted);
    } catch (err) {
      if (err.status === 409 && err.outside) setOutside(err.outside);
      else {
        setError(err.message);
        setFields(err.fields || {});
      }
      setBusy(false);
    }
  }

  const plans = outside ? [...outside.activities, ...outside.proposals.map((p) => ({ ...p, proposal: true }))] : [];

  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      <DialogHeader id={titleId} title="Edit trip details" onClose={onClose} />
      <form className="trip-edit-form" noValidate onSubmit={save}>
        <Field id="edit-trip-name" label="Trip name *" placeholder="Alexandria weekend" value={form.name}
          onChange={update("name")} error={fields.name} required />
        <Field id="edit-trip-destination" label="Destination *" placeholder="Alexandria, Egypt" value={form.destination}
          onChange={update("destination")} error={fields.destination} icon={<Icon name="pin" size={18} strokeWidth={2} />} required />
        <div className="trip-edit-form__dates">
          <Field id="edit-trip-start" label="Start date *" type="date" value={form.startDate}
            onChange={update("startDate")} error={fields.startDate} required />
          <Field id="edit-trip-end" label="End date *" type="date" min={form.startDate || undefined} value={form.endDate}
            onChange={update("endDate")} error={fields.endDate} required />
        </div>
        <Field id="edit-trip-description" label="Description" as="textarea" rows={3}
          placeholder="Long weekend by the sea. Train both ways, one hotel."
          value={form.description} onChange={update("description")} error={fields.description} />

        {outside && (
          <div className="alert trip-edit-form__outside" role="alert">
            <p>
              {plans.length === 1 ? "This plan is on a day" : `These ${plans.length} plans are on days`} the new dates leave out.
              Saving will delete {plans.length === 1 ? "it" : "them"}:
            </p>
            <ul>
              {plans.map((p) => (
                <li key={`${p.proposal ? "p" : "a"}${p.id}`}>
                  {p.name} · {dayLabel(p.day)} {p.startTime}{p.proposal && " (open proposal)"}
                </li>
              ))}
            </ul>
            <p>To keep {plans.length === 1 ? "it" : "them"}, move {plans.length === 1 ? "it" : "them"} to another day first, or change the dates.</p>
          </div>
        )}
        {error && <p className="alert" role="alert">{error}</p>}
        <div className="dialog__actions">
          <Button type="submit" variant={outside ? "danger" : undefined} disabled={busy}>
            {busy ? "Saving…" : outside ? `Delete ${plans.length === 1 ? "it" : "them"} and save` : "Save changes"}
          </Button>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}
