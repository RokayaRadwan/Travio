// UC-11 Edit trip details (organizer only, FR-16).
import { useId, useState } from "react";
import { api } from "../api";
import { Button } from "./Button.jsx";
import Dialog, { DialogHeader } from "./Dialog.jsx";
import Field from "./Field.jsx";
import Icon from "./Icon.jsx";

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

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setError("");
    setFields({});
    setBusy(true);
    try {
      const { trip: updated } = await api(`/trips/${trip.id}`, { method: "PUT", body: form });
      onSaved(updated);
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
      setBusy(false);
    }
  }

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

        {error && <p className="alert" role="alert">{error}</p>}
        <div className="dialog__actions">
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</Button>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  );
}
