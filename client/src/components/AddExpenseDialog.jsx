// UC-22 Add expense (SRS Figure 3.6) and UC-23 Edit expense (pass `expense`).
// Records money one member spent for the group and how it is shared: equally
// between the members ticked, or by custom amounts that must add up to the total
// before the expense can be saved.
// A receipt can be attached (FR-44): it's sent after the expense is saved, so a
// receipt that fails never stops the expense from being saved.
import { useId, useRef, useState } from "react";
import { api, ApiError } from "../api";
import { Button } from "./Button.jsx";
import Dialog, { DialogHeader } from "./Dialog.jsx";
import { CATEGORIES, equalShares, formatEGP, toInput, toPiastres, todayInput } from "../lib/money";
import "./Expenses.css";

// FR-44: the server's rules (lib/documents.js), checked here first to save an upload.
const RECEIPT_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;
const RECEIPT_ERROR = "Receipt must be JPG, PNG or PDF up to 5 MB";
const sizeLabel = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

// When editing: was the expense split equally between the members who share it?
// If so the form opens on "Equally" with them ticked, otherwise on "Custom amounts".
function initialSplit(expense, members) {
  const everyone = members.map((m) => m.membershipId);
  if (!expense) return { split: "equal", included: everyone, custom: {} };
  const shareOf = (id) => expense.shares.find((s) => s.membershipId === id)?.amount;
  const ids = everyone.filter((id) => shareOf(id) !== undefined);
  const expected = equalShares(expense.amount, ids.length);
  const isEqual = ids.length === expense.shares.length && ids.every((id, i) => shareOf(id) === expected[i]);
  if (isEqual) return { split: "equal", included: ids, custom: {} };
  const custom = {};
  for (const s of expense.shares) custom[s.membershipId] = toInput(s.amount);
  return { split: "custom", included: everyone, custom };
}

export default function AddExpenseDialog({ tripId, members, meMembershipId, expense, onSaved, onClose }) {
  const titleId = useId();
  const saving = useRef(false);
  const editing = Boolean(expense);
  const [start] = useState(() => initialSplit(expense, members));
  const [description, setDescription] = useState(expense?.description ?? "");
  const [amountText, setAmountText] = useState(expense ? toInput(expense.amount) : "");
  const [expenseDate, setExpenseDate] = useState(() => (expense ? expense.expenseDate.slice(0, 10) : todayInput()));
  const [category, setCategory] = useState(expense?.category ?? "food");
  const [categoryNote, setCategoryNote] = useState(expense?.categoryNote ?? ""); // what "Other" means
  const [paidById, setPaidById] = useState(expense?.paidBy.membershipId ?? meMembershipId ?? members[0]?.membershipId);
  const [split, setSplit] = useState(start.split);
  const [included, setIncluded] = useState(start.included); // equal split
  const [custom, setCustom] = useState(start.custom); // membershipId -> text typed
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState({});
  const [receiptFile, setReceiptFile] = useState(null); // a new receipt chosen in this form
  const [keepReceipt, setKeepReceipt] = useState(Boolean(expense?.receipt)); // false = remove it on save
  const receiptInput = useRef(null);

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

  function chooseReceipt(e) {
    const file = e.target.files[0];
    e.target.value = ""; // so the same file can be chosen again after an error
    if (!file) return;
    if (!RECEIPT_TYPES.includes(file.type) || file.size > RECEIPT_MAX_BYTES) {
      setFields((f) => ({ ...f, receipt: RECEIPT_ERROR }));
      return;
    }
    setFields(({ receipt, ...rest }) => rest); // eslint-disable-line no-unused-vars
    setReceiptFile(file);
  }

  function removeReceipt() {
    setReceiptFile(null);
    setKeepReceipt(false);
    setFields(({ receipt, ...rest }) => rest); // eslint-disable-line no-unused-vars
  }

  // After the expense is saved: send the new receipt, or remove the old one.
  // Returns the receipt as it now is ({ name, mimeType, size } or null).
  async function saveReceipt(expenseId) {
    const path = `/trips/${tripId}/expenses/${expenseId}/receipt`;
    if (receiptFile) {
      const form = new FormData();
      form.append("receipt", receiptFile);
      return (await api(path, { method: "PUT", body: form })).receipt;
    }
    if (editing && expense.receipt && !keepReceipt) {
      await api(path, { method: "DELETE" });
      return null;
    }
    return editing ? expense.receipt ?? null : null;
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
      const result = editing
        ? await api(`/trips/${tripId}/expenses/${expense.id}`, { method: "PUT", body })
        : await api(`/trips/${tripId}/expenses`, { method: "POST", body });
      let receiptFailed = false;
      try {
        result.expense.receipt = await saveReceipt(result.expense.id);
      } catch (err) {
        // The expense itself is saved. Say why the receipt isn't; the list behind
        // reopens this form on the saved expense, so Save changes tries again.
        receiptFailed = true;
        const reason = err instanceof ApiError && err.status < 500 ? err.message : "the upload didn't finish";
        setFields({ receipt: `The expense is saved, but its receipt isn't (${reason}). Select Save changes to try again, or Cancel to keep the expense without it.` });
      }
      onSaved(result, editing, receiptFailed);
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
      <DialogHeader id={titleId} title={editing ? "Edit expense" : "Add expense"} onClose={onClose} />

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
                  aria-invalid={!!fields.categoryNote} autoFocus={!editing} />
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

        <div className="exp-field">
          <span className="exp-field__label" id={`${titleId}-receipt`}>Receipt (optional)</span>
          <div className="exp-receipt" aria-labelledby={`${titleId}-receipt`} role="group">
            {receiptFile ? (
              <span className="exp-receipt__name">{receiptFile.name} · {sizeLabel(receiptFile.size)}</span>
            ) : keepReceipt && expense?.receipt ? (
              <a className="exp-receipt__name" href={`/api/trips/${tripId}/expenses/${expense.id}/receipt`} target="_blank" rel="noreferrer">
                {expense.receipt.name}
              </a>
            ) : (
              <span className="exp-receipt__name exp-receipt__name--none">No receipt</span>
            )}
            <button type="button" className="exp-link-btn" onClick={() => receiptInput.current?.click()}>
              {receiptFile || (keepReceipt && expense?.receipt) ? "Replace" : "Attach receipt"}
            </button>
            {(receiptFile || (keepReceipt && expense?.receipt)) && (
              <button type="button" className="exp-link-btn" onClick={removeReceipt}>Remove</button>
            )}
          </div>
          {/* image types let a phone offer its camera as well as its files */}
          <input ref={receiptInput} type="file" accept={RECEIPT_TYPES.join(",")} onChange={chooseReceipt} hidden
            aria-label="Choose a receipt photo or PDF" />
          <p className="bal-note bal-note--top">JPG, PNG or PDF up to 5 MB. Every member of the trip can open it.</p>
          {fieldError("receipt")}
        </div>

        {error && !Object.keys(fields).length && <p className="alert" role="alert">{error}</p>}

        <div className="exp-actions">
          <button type="button" className="exp-link-btn" onClick={onClose}>Cancel</button>
          <Button onClick={save} disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Save expense"}</Button>
        </div>
      </form>
    </Dialog>
  );
}