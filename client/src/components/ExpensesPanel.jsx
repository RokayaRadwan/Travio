// Expenses tab: UC-24 View expenses (with filters), UC-22 Add expense,
// UC-23 Edit or delete expense.
// The filter lives in Trip.jsx so the Budget and Balances card can set it too
// (SRS Figure 3.7: selecting a category or balance opens the filtered list).
// After any change it calls onChanged() so that card refreshes. It also reloads when
// `version` goes up: another member changed something (FR-57).
// Each expense links to its receipt, if it has one (FR-44).
import { useEffect, useState } from "react";
import { api } from "../api";
import { useToast } from "../lib/toastContext";
import { CATEGORIES, categoryLabel, formatEGP } from "../lib/money";
import AddExpenseDialog from "./AddExpenseDialog.jsx";
import { Button } from "./Button.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import Pill from "./Pill.jsx";
import "./Expenses.css";

const shortDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const receiptUrl = (tripId, expenseId) => `/api/trips/${tripId}/expenses/${expenseId}/receipt`;

// The list itself, separate from loading so it's easy to test.
export function ExpenseList({ tripId, expenses, filtered, onEdit, onDelete }) {
  if (!expenses.length) {
    return (
      <p className="exp-empty">
        {filtered ? "No expenses match this filter." : "No expenses yet. Add the first one after someone pays for the group."}
      </p>
    );
  }
  return (
    <ul className="exp-list">
      {expenses.map((e) => (
        <li key={e.id} className="exp-item">
          <div className="exp-item__main">
            <div className="exp-item__title">
              <b>{e.description}</b> <Pill tone="grey">{e.category === "other" && e.categoryNote ? e.categoryNote : categoryLabel(e.category)}</Pill>
            </div>
            <div className="exp-item__meta">
              {shortDate(e.expenseDate)} · Paid by {e.paidBy.name} ·{" "}
              {e.shares.length === 1 ? `for ${e.shares[0].name}` : `split ${e.shares.length} ways`}
              {e.receipt && (
                <>
                  {" · "}
                  <a className="exp-receipt-link" href={receiptUrl(tripId, e.id)} target="_blank" rel="noreferrer"
                    aria-label={`Open the receipt for ${e.description}`}>Receipt</a>
                </>
              )}
            </div>
          </div>
          <div className="exp-item__amount">{formatEGP(e.amount)}</div>
          {(e.canEdit || e.canDelete) && (
            <div className="exp-item__actions">
              {e.canEdit && (
                <button type="button" className="exp-link-btn" onClick={() => onEdit(e)} aria-label={`Edit ${e.description}`}>Edit</button>
              )}
              {e.canDelete && (
                <button type="button" className="exp-item__delete" onClick={() => onDelete(e)} aria-label={`Delete ${e.description}`}>Delete</button>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

// Category and person filters above the list.
export function ExpenseFilters({ filter, members, onChange }) {
  const active = Boolean(filter.category || filter.membershipId);
  return (
    <div className="exp-filters" role="group" aria-label="Filter expenses">
      <select className="exp-input exp-filters__select" aria-label="Filter by category" value={filter.category || ""}
        onChange={(e) => onChange({ ...filter, category: e.target.value || undefined })}>
        <option value="">All categories</option>
        {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <select className="exp-input exp-filters__select" aria-label="Filter by person" value={filter.membershipId || ""}
        onChange={(e) => onChange({ ...filter, membershipId: e.target.value ? Number(e.target.value) : undefined })}>
        <option value="">Everyone</option>
        {members.map((m) => <option key={m.membershipId} value={m.membershipId}>{m.name} (paid or shared)</option>)}
      </select>
      {active && <button type="button" className="exp-link-btn" onClick={() => onChange({})}>Clear filters</button>}
    </div>
  );
}

export default function ExpensesPanel({ tripId, members, meMembershipId, filter = {}, onFilterChange, onChanged, version }) {
  const toast = useToast();
  const [expenses, setExpenses] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState(null); // null = closed, {} = new expense, an expense = edit it
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [reloadKey, setReloadKey] = useState(0); // bump to fetch the list again

  const query = new URLSearchParams();
  if (filter.category) query.set("category", filter.category);
  if (filter.membershipId) query.set("membershipId", String(filter.membershipId));
  const qs = query.toString();

  // Fetch when the trip, the filter, reloadKey or version (a live update) changes. A slower,
  // older request (e.g. after a quick filter change) is ignored, so the list never shows stale data.
  useEffect(() => {
    let current = true;
    api(`/trips/${tripId}/expenses${qs ? `?${qs}` : ""}`)
      .then((data) => { if (current) { setLoadError(""); setExpenses(data.expenses); } })
      .catch((err) => { if (current) setLoadError(err.message); });
    return () => { current = false; };
  }, [tripId, qs, reloadKey, version]);

  const reload = () => setReloadKey((k) => k + 1);

  // receiptFailed: the expense was saved but its receipt wasn't (FR-44). The form stays
  // open on the saved expense, with the reason beside the receipt, so it can be tried again.
  function saved({ expense, alerts }, wasEdit, receiptFailed) {
    setEditing(receiptFailed ? expense : null);
    toast(`${wasEdit ? "Updated" : "Added"} ${expense.description} · ${formatEGP(expense.amount)}`);
    // SRS Figure 3.7: "Food has reached 85% of its budget."
    for (const a of alerts || []) {
      toast(a.level === "over"
        ? `${categoryLabel(a.category)} is over its budget (${a.percent}%)`
        : `${categoryLabel(a.category)} has reached ${a.percent}% of its budget`);
    }
    reload();
    onChanged?.();
  }

  async function confirmDelete() {
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await api(`/trips/${tripId}/expenses/${deleting.id}`, { method: "DELETE" });
      toast(`Deleted ${deleting.description}`);
      setDeleting(null);
      reload();
      onChanged?.();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleteBusy(false);
    }
  }

  const filtered = Boolean(filter.category || filter.membershipId);
  const total = expenses?.reduce((s, e) => s + e.amount, 0) ?? 0;

  return (
    <>
      <div className="trip-panel__head">
        <h2 className="trip-panel__title">
          Expenses{expenses ? ` · ${expenses.length}` : ""}
          {expenses?.length ? <span className="exp-total"> · {formatEGP(total)}</span> : null}
        </h2>
        <Button onClick={() => setEditing({})}>Add expense</Button>
      </div>

      <ExpenseFilters filter={filter} members={members} onChange={(f) => onFilterChange?.(f)} />

      {loadError && <p className="alert" role="alert">{loadError}</p>}
      {!expenses && !loadError && <p className="page-loading">Loading expenses…</p>}
      {expenses && (
        <ExpenseList tripId={tripId} expenses={expenses} filtered={filtered}
          onEdit={(e) => setEditing(e)}
          onDelete={(e) => { setDeleteError(""); setDeleting(e); }} />
      )}

      {editing && (
        <AddExpenseDialog tripId={tripId} members={members} meMembershipId={meMembershipId}
          expense={editing.id ? editing : undefined} onSaved={saved} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete "${deleting.description}"?`}
          confirmLabel="Delete expense"
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
          busy={deleteBusy}
          error={deleteError}
        >
          Everyone's balances will be recalculated without it. This can't be undone.
        </ConfirmDialog>
      )}
    </>
  );
}