// UC-08 Create trip. Not drawn in the designs: Login form styling on a
// centred 560px card (handoff). No budget field: the API has none yet.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import AppHeader from "../components/AppHeader.jsx";
import { Button } from "../components/Button.jsx";
import Card from "../components/Card.jsx";
import Field from "../components/Field.jsx";
import useTitle from "../lib/useTitle";
import "./CreateTrip.css";

export default function CreateTrip() {
  useTitle("Plan a new trip");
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
    <>
      <AppHeader back={{ to: "/", label: "My trips" }} />
      <main className="create">
        <Card className="create__card">
          <h1 className="create__title">Plan a new trip</h1>
          <p className="create__sub">Pick a destination and dates. You can invite people once it's created.</p>

          <form onSubmit={handleSubmit} className="create__form" noValidate>
            <Field id="trip-name" label="Trip name" placeholder="Istanbul summer trip" value={form.name} onChange={update("name")} error={fields.name} />
            <Field id="trip-destination" label="Destination" placeholder="Istanbul, Turkey" value={form.destination} onChange={update("destination")} error={fields.destination} />
            <div className="create__dates">
              <Field id="trip-start" label="Start date" type="date" value={form.startDate} onChange={update("startDate")} error={fields.startDate} />
              <Field id="trip-end" label="End date" type="date" min={form.startDate || undefined} value={form.endDate} onChange={update("endDate")} error={fields.endDate} />
            </div>
            <Field id="trip-description" label="Description (optional)" as="textarea" rows={3} value={form.description} onChange={update("description")} error={fields.description} />
            {error && <p className="alert" role="alert">{error}</p>}
            <Button type="submit" size="lg" block disabled={busy}>{busy ? "Creating…" : "Create trip"}</Button>
            <Link to="/" className="create__cancel">Cancel</Link>
          </form>
        </Card>
      </main>
    </>
  );
}
