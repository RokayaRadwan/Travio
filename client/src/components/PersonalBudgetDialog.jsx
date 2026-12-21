// UC-27 Set personal budget (FR-56): a private limit for the member's own share of
// the spending. Only they can see it. An empty box removes it (UC-27 A1).
import { useId, useRef, useState } from "react";
import { api } from "../api";
import { Button } from "./Button.jsx";
import Dialog, { DialogHeader } from "./Dialog.jsx";
import { toInput, toPiastres } from "../lib/money";
import "./Expenses.css";

export default function PersonalBudgetDialog({ tripId, limitAmount, onSaved, onClose }) {
  const titleId = useId();
  const saving = useRef(false);
  const [text, setText] = useState(limitAmount ? toInput(limitAmount) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");

  async function save(e) {
    e?.preventDefault();
    if (saving.current) return;
    const trimmed = text.trim();
    const amount = trimmed ? toPiastres(trimmed) : null;
    if (trimmed && amount === null) return setFieldError("Enter an amount, e.g. 2000 or 2000.50");
    if (trimmed && amount === 0) return setFieldError("Enter a limit greater than zero");
    setFieldError("");
    if (amount === (limitAmount ?? null)) { onClose(); return; }

    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const { personal } = await api(`/trips/${tripId}/personal-budget`, { method: "PUT", body: { limitAmount: amount } });
      onSaved(personal);
    } catch (err) {
      setError(err.fields?.limitAmount ?? err.message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      <DialogHeader id={titleId} title="My personal budget" onClose={onClose} />
      <form className="exp-form" onSubmit={save} noValidate>
        <p className="bal-note bal-note--top">
          Compared with the total of your own shares. Only you can see it. Leave the box empty to remove it.
        </p>
        <label className="exp-field">
          <span className="exp-field__label">My limit (EGP)</span>
          <input className="exp-input" inputMode="decimal" placeholder="No limit" value={text} autoFocus
            onChange={(e) => setText(e.target.value)} aria-invalid={!!fieldError} />
          {fieldError && <p className="exp-field__error" role="alert">{fieldError}</p>}
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <div className="exp-actions">
          <button type="button" className="exp-link-btn" onClick={onClose}>Cancel</button>
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
