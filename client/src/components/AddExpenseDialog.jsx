// UC-22 Add expense (SRS Figure 3.6). Records money one member spent for the
// group and how it is shared: equally between the members ticked, or by custom
// amounts that must add up to the total before the expense can be saved.
// The receipt photo (Figure 3.6) comes later, with the Documents tab.
import { useId, useRef, useState } from "react";
import { api } from "../api";
import { Button } from "./Button.jsx";
import Dialog, { DialogHeader } from "./Dialog.jsx";
import { CATEGORIES, equalShares, formatEGP, toPiastres, todayInput } from "../lib/money";
import "./Expenses.css";

export default function AddExpenseDialog({ tripId, members, meMembershipId, onSaved, onClose }) {
  const titleId = useId();
  const saving = useRef(false);
  const [description, setDescription] = useState("");
  const [amountText, setAmountText] = useState("");
  const [expenseDate, setExpenseDate] = useState(todayInput);
  const [category, setCategory] = useState("food");
  const [categoryNote, setCategoryNote] = useState(""); // what "Other" means
  const [paidById, setPaidById] = useState(meMembershipId ?? members[0]?.membershipId);
  const [split, setSplit] = useState("equal");
  const [included, setIncluded] = useState(() => members.map((m) => m.membershipId)); // equal split
  const [custom, setCustom] = useState({}); // membershipId -> text typed
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});

  const amount = toPiastres(amountText);
  const sharedBy = members.filter((m) => included.includes(m.membershipId));
  const equal = amount ? equalShares(amount, sharedBy.length) : [];
  const customAmounts = members.map((m) => (custom[m.membershipId] ? toPiastres(custom[m.membershipId]) : 0));
  const customValid = customAmounts.every((a) => a !== null);
  const customTotal = customValid ? customAmounts.reduce((s, a) => s + a, 0) : null;
  const customMatches = amount !== null && customTotal === amount;

  function toggle(id) {
    setIncluded((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }

  // Splits what's left of the total equally between members with an empty box.
  function fillRemaining() {
    if (!amount || !customValid) return;
    const empty = members.filter((m) => !custom[m.membershipId]);
    if (!empty.length) return;
    const parts = equalShares(Math.max(amount - customTotal, 0), empty.length);
    const next = { ...custom };
    empty.forEach((m, i) => { next[m.membershipId] = (parts[i] / 100).toFixed(2); });
    setCustom(next);
  }

  async function save(e) {
    e?.preventDefault();
    if (saving.current) return;
    const problems = {};
    if (!description.trim()) problems.description = "Enter a description";
    if (!amount) problems.amount = "Enter an amount, e.g. 1500 or 1500.50";
    if (category === "other" && !categoryNote.trim()) problems.categoryNote = "Say what kind of expense this is, e.g. Souvenirs";
    if (split === "equal" && !sharedBy.length) problems.shares = "Tick at least one member";
    if (split === "custom" && amount && !customMatches) {
      problems.shares = customValid ? "The shares must add up to the total" : "Enter each share as an amount, e.g. 300 or 300.50";
    }
    setFields(problems);
    if (Object.keys(problems).length) return;

    const body = { description: description.trim(), amount, category, expenseDate, paidById, split };
    if (category === "other") body.categoryNote = categoryNote.trim();
    if (split === "equal") body.memberIds = sharedBy.map((m) => m.membershipId);
    else body.shares = members.map((m, i) => ({ membershipId: m.membershipId, amount: customAmounts[i] }));

    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await api(`/trips/${tripId}/expenses`, { method: "POST", body });
      onSaved(result);
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const fieldError = (name) => fields[name] && <p className="exp-field__error" role="alert">{fields[name]}</p>;

  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      <DialogHeader id={titleId} title="Add expense" onClose={onClose} />

      <form className="exp-form" onSubmit={save} noValidate>
        <label className="exp-field">
          <span className="exp-field__label">Description</span>
          <input className="exp-input" value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Dinner at the fish market" maxLength={120} aria-invalid={!!fields.description} />
          {fieldError("description")}
        </label>

        <div className="exp-row">
          <label className="exp-field">
            <span className="exp-field__label">Amount (EGP)</span>
            <input className="exp-input" inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)}
              placeholder="0.00" aria-invalid={!!fields.amount} />
            {fieldError("amount")}
          </label>
          <label className="exp-field">
            <span className="exp-field__label">Date</span>
            <input className="exp-input" type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)}
              aria-invalid={!!fields.expenseDate} />
            {fieldError("expenseDate")}
          </label>
        </div>

        <div className="exp-row">
          <div className="exp-field">
            <label className="exp-field__label" htmlFor="exp-category">Category</label>
            <select id="exp-category" className="exp-input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            {fieldError("category")}
            {category === "other" && (
              <>
                <input className="exp-input" value={categoryNote} onChange={(e) => setCategoryNote(e.target.value)}
                  placeholder="What kind? e.g. Souvenirs" maxLength={40} aria-label="What kind of expense"
                  aria-invalid={!!fields.categoryNote} autoFocus />
                {fieldError("categoryNote")}
              </>
            )}
          </div>
          <label className="exp-field">
            <span className="exp-field__label">Paid by</span>
            <select className="exp-input" value={paidById} onChange={(e) => setPaidById(Number(e.target.value))}>
              {members.map((m) => (
                <option key={m.membershipId} value={m.membershipId}>
                  {m.name}{m.membershipId === meMembershipId ? " (you)" : ""}
                </option>
              ))}
            </select>
            {fieldError("paidById")}
          </label>
        </div>

        <fieldset className="exp-split">
          <legend className="exp-field__label">Split</legend>
          <div className="exp-seg" role="radiogroup" aria-label="How to split">
            {[["equal", "Equally"], ["custom", "Custom amounts"]].map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={split === id}
                className={`exp-seg__btn${split === id ? " exp-seg__btn--on" : ""}`} onClick={() => setSplit(id)}>
                {label}
              </button>
            ))}
          </div>

          <ul className="exp-split__list">
            {members.map((m, i) => (
              <li key={m.membershipId} className="exp-split__row">
                {split === "equal" ? (
                  <>
                    <label className="exp-split__who">
                      <input type="checkbox" checked={included.includes(m.membershipId)} onChange={() => toggle(m.membershipId)} />
                      {m.name}
                    </label>
                    <span className="exp-split__amt">
                      {included.includes(m.membershipId) && amount ? formatEGP(equal[sharedBy.indexOf(m)]) : "—"}
                    </span>
                  </>
                ) : (
                  <>
                    <label className="exp-split__who" htmlFor={`share-${m.membershipId}`}>{m.name}</label>
                    <input id={`share-${m.membershipId}`} className="exp-input exp-split__input" inputMode="decimal"
                      placeholder="0.00" value={custom[m.membershipId] || ""}
                      onChange={(e) => setCustom({ ...custom, [m.membershipId]: e.target.value })}
                      aria-invalid={customAmounts[i] === null} />
                  </>
                )}
              </li>
            ))}
          </ul>

          {split === "custom" && (
            <div className={`exp-split__total${customMatches ? " exp-split__total--ok" : ""}`} aria-live="polite">
              Total split: {customValid ? formatEGP(customTotal) : "—"}
              {amount ? (customMatches ? " ✓" : ` of ${formatEGP(amount)}`) : ""}
              {amount && customValid && !customMatches && (
                <button type="button" className="exp-link-btn" onClick={fillRemaining}>Split the rest equally</button>
              )}
            </div>
          )}
          {fieldError("shares")}
          {fieldError("split")}
        </fieldset>

        {error && !Object.keys(fields).length && <p className="alert" role="alert">{error}</p>}

        <div className="exp-actions">
          <button type="button" className="exp-link-btn" onClick={onClose}>Cancel</button>
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save expense"}</Button>
        </div>
      </form>
    </Dialog>
  );
}