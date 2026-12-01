// UC-08 Create trip
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";

export default function CreateTrip() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", destination: "", startDate: "", endDate: "", description: "" });
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setFields({});
    setBusy(true);
    try {
      const { trip } = await api("/trips", { method: "POST", body: form });
      navigate(`/trips/${trip.id}`);
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
      setBusy(false);
    }
  }

  return (
    <main className="page narrow">
      <p><Link to="/">← My trips</Link></p>
      <h1>Create a trip</h1>
      <form onSubmit={handleSubmit} className="form" noValidate>
        {error && <p className="alert" role="alert">{error}</p>}
        <label>Trip name<input value={form.name} onChange={update("name")} placeholder="Istanbul summer trip" />
          {fields.name && <span className="field-error">{fields.name}</span>}</label>
        <label>Destination<input value={form.destination} onChange={update("destination")} placeholder="Istanbul, Turkey" />
          {fields.destination && <span className="field-error">{fields.destination}</span>}</label>
        <div className="row">
          <label>Start date<input type="date" value={form.startDate} onChange={update("startDate")} />
            {fields.startDate && <span className="field-error">{fields.startDate}</span>}</label>
          <label>End date<input type="date" value={form.endDate} min={form.startDate || undefined} onChange={update("endDate")} />
            {fields.endDate && <span className="field-error">{fields.endDate}</span>}</label>
        </div>
        <label>Description (optional)<textarea rows={3} value={form.description} onChange={update("description")} />
          {fields.description && <span className="field-error">{fields.description}</span>}</label>
        <button type="submit" disabled={busy}>{busy ? "Creating…" : "Create trip"}</button>
      </form>
    </main>
  );
}
