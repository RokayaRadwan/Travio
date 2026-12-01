// UC-26 Set trip and category budgets (organizer only). One limit for the whole
// trip and one per category; leave a box empty for no limit. Members are warned
// when spending reaches the alert level.
import { useId, useRef, useState } from "react";
import { api } from "../api";
import { Button } from "./Button.jsx";
import Dialog, { DialogHeader } from "./Dialog.jsx";
import { CATEGORIES, toInput, toPiastres } from "../lib/money";
import "./Expenses.css";

const ROWS = [{ id: null, label: "Whole trip" }, ...CATEGORIES];
const keyOf = (category) => category ?? "trip";

export default function BudgetDialog({ tripId, budgets, onSaved, onClose }) {
  const titleId = useId();
  const saving = useRef(false);
  const existing = (category) => budgets.find((b) => b.category === category);
  const [limits, setLimits] = useState(() =>
    Object.fromEntries(ROWS.map((r) => [keyOf(r.id), existing(r.id) ? toInput(existing(r.id).limitAmount) : ""])));
  const [alertText, setAlertText] = useState(String(budgets[0]?.alertPercent ?? 80));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});

  async function save(e) {
    e?.preventDefault();
    if (saving.current) return;

    const problems = {};
    const alertPercent = Number(alertText);
    if (!Number.isInteger(alertPercent) || alertPercent < 1 || alertPercent > 100) problems.alert = "Enter a whole number from 1 to 100";
    const changes = []; // { category, limitAmount } to set, or { category, remove: id }
    for (const r of ROWS) {
      const text = limits[keyOf(r.id)].trim();
      const before = existing(r.id);
      if (!text) {
        if (before) changes.push({ category: r.id, remove: before.id });
        continue;
      }
      const limitAmount = toPiastres(text);
      if (!limitAmount) { problems[keyOf(r.id)] = "Enter an amount, e.g. 2000"; continue; }
      if (!before || before.limitAmount !== limitAmount || before.alertPercent !== alertPercent) {
        changes.push({ category: r.id, limitAmount });
      }
    }
    setFields(problems);
    if (Object.keys(problems).length) return;
    if (!changes.length) { onClose(); return; }

    saving.current = true;
    setBusy(true);
    setError("");
    try {
      for (const c of changes) {
        if (c.remove) await api(`/trips/${tripId}/budgets/${c.remove}`, { method: "DELETE" });
        else await api(`/trips/${tripId}/budgets`, { method: "PUT", body: { category: c.category, limitAmount: c.limitAmount, alertPercent } });
      }
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      <DialogHeader id={titleId} title="Budgets" onClose={onClose} />
      <form className="exp-form" onSubmit={save} noValidate>
        <p className="bal-note bal-note--top">Leave a box empty for no limit. Amounts in EGP.</p>
        <ul className="exp-split__list">
          {ROWS.map((r) => (
            <li key={keyOf(r.id)} className="exp-split__row">
              <label className="exp-split__who" htmlFor={`budget-${keyOf(r.id)}`}>{r.label}</label>
              <input id={`budget-${keyOf(r.id)}`} className="exp-input exp-split__input" inputMode="decimal" placeholder="No limit"
                value={limits[keyOf(r.id)]} onChange={(e) => setLimits({ ...limits, [keyOf(r.id)]: e.target.value })}
                aria-invalid={!!fields[keyOf(r.id)]} />
            </li>
          ))}
        </ul>
        {ROWS.some((r) => fields[keyOf(r.id)]) && <p className="exp-field__error" role="alert">Enter each limit as an amount, e.g. 2000 or 2000.50</p>}

        <label className="exp-field">
          <span className="exp-field__label">Warn everyone when spending reaches (%)</span>
          <input className="exp-input exp-split__input" inputMode="numeric" value={alertText}
            onChange={(e) => setAlertText(e.target.value)} aria-invalid={!!fields.alert} />
          {fields.alert && <p className="exp-field__error" role="alert">{fields.alert}</p>}
        </label>

        {error && <p className="alert" role="alert">{error}</p>}
        <div className="exp-actions">
          <button type="button" className="exp-link-btn" onClick={onClose}>Cancel</button>
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save budgets"}</Button>
        </div>
      </form>
    </Dialog>
  );
}