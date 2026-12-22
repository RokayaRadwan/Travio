// FR-51: record part of a suggested repayment ("Other amount"). The box starts at what
// is left to record; the server refuses more than is still owed.
import { useId, useRef, useState } from "react";
import { api, ApiError } from "../api";
import { Button } from "./Button.jsx";
import Dialog, { DialogHeader } from "./Dialog.jsx";
import { formatEGP, toInput, toPiastres } from "../lib/money";
import "./Expenses.css";

export default function RepaymentDialog({ tripId, suggestion, onSaved, onClose }) {
  const titleId = useId();
  const saving = useRef(false);
  const { fromId, fromName, toId, toName, amount: suggested } = suggestion;
  const [text, setText] = useState(toInput(suggested));
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");

  async function save(e) {
    e?.preventDefault();
    if (saving.current) return;
    const amount = toPiastres(text);
    if (!amount) return setFieldError("Enter an amount, e.g. 500 or 500.50");
    if (amount > suggested) return setFieldError(`Enter at most ${formatEGP(suggested)}`);
    setFieldError("");

    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const { repayment } = await api(`/trips/${tripId}/repayments`, { method: "POST", body: { fromId, toId, amount } });
      onSaved(amount, repayment.confirmed);
    } catch (err) {
      if (err instanceof ApiError && err.fields.amount) setFieldError(err.fields.amount);
      else setError(err instanceof ApiError && err.status < 500
        ? Object.values(err.fields)[0] ?? err.message
        : "Couldn't record the repayment. Please try again.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      <DialogHeader id={titleId} title="Record a repayment" onClose={onClose} />
      <form className="exp-form" onSubmit={save} noValidate>
        <p className="bal-note bal-note--top">
          {fromName} pays {toName}. Left to record: {formatEGP(suggested)}. Record what was actually paid;
          the rest stays as still owed. {toName} confirms it before the balances change.
        </p>
        <label className="exp-field">
          <span className="exp-field__label">Amount paid (EGP)</span>
          <input className="exp-input" inputMode="decimal" value={text} autoFocus
            onChange={(e) => setText(e.target.value)} aria-invalid={!!fieldError} />
          {fieldError && <p className="exp-field__error" role="alert">{fieldError}</p>}
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <div className="exp-actions">
          <button type="button" className="exp-link-btn" onClick={onClose}>Cancel</button>
          <Button onClick={save} disabled={busy}>{busy ? "Recording…" : "Record"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
