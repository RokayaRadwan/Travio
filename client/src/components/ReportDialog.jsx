// UC-30 Report a member. Any member can report another member of the same trip;
// an administrator reviews it on the admin Reports page.
import { useId, useState } from "react";
import { api } from "../api";
import { Button } from "./Button.jsx";
import Dialog, { DialogHeader } from "./Dialog.jsx";
import { REPORT_REASONS } from "../lib/reports";
import "./Expenses.css";
import "./ReportDialog.css";

export default function ReportDialog({ tripId, member, onSent, onClose }) {
  const titleId = useId();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [fields, setFields] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e) {
    e?.preventDefault();
    if (busy) return;
    const problems = {};
    if (!reason) problems.reason = "Choose a reason";
    if (reason === "other" && !details.trim()) problems.details = "Say what happened";
    setFields(problems);
    if (Object.keys(problems).length) return;

    setBusy(true);
    setError("");
    try {
      await api(`/trips/${tripId}/reports`, { method: "POST", body: { membershipId: member.membershipId, reason, details } });
      onSent();
    } catch (err) {
      if (Object.keys(err.fields || {}).length) setFields(err.fields);
      else setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      <DialogHeader id={titleId} title={`Report ${member.name}`} onClose={onClose} />
      <form className="exp-form" onSubmit={send} noValidate>
        <p className="report-note">
          An administrator will look at this. {member.name.split(" ")[0]} won't see who reported them.
        </p>
        <fieldset className="report-reasons" aria-describedby={fields.reason ? "report-reason-error" : undefined}>
          <legend className="exp-field__label">What's the problem?</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r.id} className="report-reason">
              <input type="radio" name="report-reason" value={r.id} checked={reason === r.id}
                onChange={() => { setReason(r.id); setFields((f) => ({ ...f, reason: undefined })); }} />
              {r.label}
            </label>
          ))}
          {fields.reason && <p id="report-reason-error" className="exp-field__error" role="alert">{fields.reason}</p>}
        </fieldset>
        <label className="exp-field">
          <span className="exp-field__label">Details{reason === "other" ? "" : " (optional)"}</span>
          <textarea id="report-details" className="exp-input report-details" rows={3} maxLength={1000}
            value={details} onChange={(e) => setDetails(e.target.value)} aria-invalid={!!fields.details} />
          {fields.details && <p className="exp-field__error" role="alert">{fields.details}</p>}
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <div className="exp-actions">
          <button type="button" className="exp-link-btn" onClick={onClose}>Cancel</button>
          <Button variant="danger" onClick={send} disabled={busy}>{busy ? "Sending…" : "Send report"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
