// Expenses tab: UC-24 View expenses, UC-22 Add expense, UC-23 Delete expense.
// After any change it calls onChanged() so the Budget and Balances card refreshes.
import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useToast } from "../lib/toastContext";
import { categoryLabel, formatEGP } from "../lib/money";
import AddExpenseDialog from "./AddExpenseDialog.jsx";
import { Button } from "./Button.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import Pill from "./Pill.jsx";
import "./Expenses.css";

const shortDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

// The list itself, separate from loading so it's easy to test.
export function ExpenseList({ expenses, onDelete }) {
  if (!expenses.length) {
    return <p className="exp-empty">No expenses yet. Add the first one after someone pays for the group.</p>;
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
            </div>
          </div>
          <div className="exp-item__amount">{formatEGP(e.amount)}</div>
          {e.canDelete && (
            <button type="button" className="exp-item__delete" onClick={() => onDelete(e)} aria-label={`Delete ${e.description}`}>
              Delete
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function ExpensesPanel({ tripId, members, meMembershipId, onChanged }) {
  const toast = useToast();
  const [expenses, setExpenses] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const load = useCallback(() => {
    api(`/trips/${tripId}/expenses`)
      .then((data) => setExpenses(data.expenses))
      .catch((err) => setLoadError(err.message));
  }, [tripId]);

  useEffect(load, [load]);

  function saved({ expense, alerts }) {
    setAdding(false);
    toast(`Added ${expense.description} · ${formatEGP(expense.amount)}`);
    // SRS Figure 3.7: "Food has reached 85% of its budget."
    for (const a of alerts || []) {
      toast(a.level === "over"
        ? `${categoryLabel(a.category)} is over its budget (${a.percent}%)`
        : `${categoryLabel(a.category)} has reached ${a.percent}% of its budget`);
    }
    load();
    onChanged?.();
  }

  async function confirmDelete() {
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await api(`/trips/${tripId}/expenses/${deleting.id}`, { method: "DELETE" });
      toast(`Deleted ${deleting.description}`);
      setDeleting(null);
      load();
      onChanged?.();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleteBusy(false);
    }
  }

  const total = expenses?.reduce((s, e) => s + e.amount, 0) ?? 0;

  return (
    <>
      <div className="trip-panel__head">
        <h2 className="trip-panel__title">
          Expenses{expenses ? ` · ${expenses.length}` : ""}
          {expenses?.length ? <span className="exp-total"> · {formatEGP(total)}</span> : null}
        </h2>
        <Button onClick={() => setAdding(true)}>Add expense</Button>
      </div>

      {loadError && <p className="alert" role="alert">{loadError}</p>}
      {!expenses && !loadError && <p className="page-loading">Loading expenses…</p>}
      {expenses && <ExpenseList expenses={expenses} onDelete={(e) => { setDeleteError(""); setDeleting(e); }} />}

      {adding && (
        <AddExpenseDialog tripId={tripId} members={members} meMembershipId={meMembershipId}
          onSaved={saved} onClose={() => setAdding(false)} />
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