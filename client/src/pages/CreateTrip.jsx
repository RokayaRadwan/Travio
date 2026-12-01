// UC-08 Create trip (CreateTrip.dc.html): step 1 of 2. "Create trip and invite
// people" opens the Invite dialog on the new trip (step 2).
// Not built yet: place suggestions (need the Maps service) and the trip budget
// (needs Rokaya's budget routes).
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { Button } from "../components/Button.jsx";
import Field from "../components/Field.jsx";
import Icon from "../components/Icon.jsx";
import TicketCard from "../components/TicketCard.jsx";
import { cityCode, formatRange } from "../lib/format";
import useTitle from "../lib/useTitle";
import "./CreateTrip.css";

const DAY_MS = 24 * 60 * 60 * 1000;

function previewDates({ startDate, endDate }) {
  if (!startDate || !endDate || endDate < startDate) return "Pick the dates";
  const days = Math.round((new Date(endDate) - new Date(startDate)) / DAY_MS) + 1;
  return `${formatRange(startDate, endDate)} · ${days} ${days === 1 ? "day" : "days"}`;
}

export default function CreateTrip() {
  useTitle("Plan a new trip");
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", destination: "", startDate: "", endDate: "", description: "" });
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(null); // "invite" | "later" while saving

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function create(then) {
    setError("");
    setFields({});
    setBusy(then);
    try {
      const { trip } = await api("/trips", { method: "POST", body: form });
      navigate(then === "invite" ? `/trips/${trip.id}?invite=1` : `/trips/${trip.id}`);
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
      setBusy(null);
    }
  }

  return (
    <div className="create">
      <header className="create__bar">
        <div className="create__bar-inner">
          <Link to="/" className="create__back"><Icon name="chevronLeft" size={18} strokeWidth={2} />My trips</Link>
          <ol className="create__steps" aria-label="Steps">
            <li className="create__step create__step--now" aria-current="step"><span className="create__step-n">1</span>Trip details</li>
            <li className="create__step-line" aria-hidden="true" />
            <li className="create__step"><span className="create__step-n">2</span>Invite members</li>
          </ol>
          <span className="create__bar-spacer" aria-hidden="true" />
        </div>
      </header>

      <main className="create__main">
        <form className="create__form" noValidate onSubmit={(e) => { e.preventDefault(); create("invite"); }}>
          <div>
            <h1 className="create__title">Where's the group going?</h1>
            <p className="create__sub">You'll be the organizer, and you can invite people next.</p>
          </div>

          <Field id="trip-name" label="Trip name *" placeholder="Alexandria weekend" value={form.name} onChange={update("name")} error={fields.name} required />
          <Field id="trip-destination" label="Destination *" placeholder="Alexandria, Egypt" value={form.destination} onChange={update("destination")}
            error={fields.destination} icon={<Icon name="pin" size={18} strokeWidth={2} />} required />
          <div className="create__dates">
            <Field id="trip-start" label="Start date *" type="date" value={form.startDate} onChange={update("startDate")} error={fields.startDate} required />
            <Field id="trip-end" label="End date *" type="date" min={form.startDate || undefined} value={form.endDate} onChange={update("endDate")} error={fields.endDate} required />
          </div>
          <Field id="trip-description" label="Description" as="textarea" rows={3} placeholder="Long weekend by the sea. Train both ways, one hotel."
            value={form.description} onChange={update("description")} error={fields.description} />

          {error && <p className="alert" role="alert">{error}</p>}
          <div className="create__buttons">
            <Button type="submit" size="lg" disabled={!!busy}>{busy === "invite" ? "Creating…" : "Create trip and invite people"}</Button>
            <Button variant="outline" size="lg" disabled={!!busy} onClick={() => create("later")}>{busy === "later" ? "Creating…" : "Create, invite later"}</Button>
          </div>
        </form>

        <aside className="create__preview" aria-label="Live preview">
          <span className="mono-label create__preview-label">Live preview</span>
          <TicketCard
            tripId={0}
            code={form.destination.trim() ? cityCode(form.destination) : "···"}
            role="organizer"
            title={form.name.trim() || "Your trip"}
            dates={previewDates(form)}
            footer={<span className="create__preview-foot">Just you, for now</span>}
          />
        </aside>
      </main>
    </div>
  );
}
