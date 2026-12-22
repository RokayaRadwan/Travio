// Budget and Balances (SRS Figure 3.7) for the side column of the Expenses tab:
// UC-25 View budget and balances, UC-26 Set budgets (organizer), UC-27 Set personal
// budget (FR-56, seen only by the member), UC-28 Record repayment: the payer records it,
// with part of the amount if needed, and the receiver confirms or rejects it (FR-50, FR-51).
// Selecting a budget or a person filters the expense list (onFilter).
// Reloads whenever `version` changes (after an expense is added, edited or deleted).
import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { useToast } from "../lib/toastContext";
import { categoryLabel, formatEGP } from "../lib/money";
import BudgetDialog from "./BudgetDialog.jsx";
import Card from "./Card.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import PersonalBudgetDialog from "./PersonalBudgetDialog.jsx";
import RepaymentDialog from "./RepaymentDialog.jsx";
import "./Expenses.css";

// The message after recording: it counts at once, or waits for the receiver.
const recordedText = (t, amount, confirmed) =>
  `Recorded: ${t.fromName} paid ${t.toName} ${formatEGP(amount)}${confirmed ? "" : `. Waiting for ${t.toName} to confirm`}`;

// What to show when a repayment couldn't be recorded (UC-28 E1, E2). If the server
// refused it, say why; otherwise (server or connection down) suggest trying again.
function recordErrorText(err) {
  if (err instanceof ApiError && err.status < 500) return Object.values(err.fields)[0] ?? err.message;
  return "Couldn't record the repayment. Please try again.";
}

// FR-56: the member's private limit against the total of their own shares.
export function PersonalBudget({ personal, onEdit }) {
  const { limitAmount, spent, percent, level } = personal;
  return (
    <Card className="trip-side-card">
      <div className="bal-head">
        <h2 className="trip-card-title">My budget</h2>
        <button type="button" className="exp-link-btn" onClick={onEdit}>{limitAmount ? "Edit" : "Set my budget"}</button>
      </div>
      {limitAmount === null ? (
        <p className="trip-side-card__text">Set a private limit for your own share of the spending. Only you can see it.</p>
      ) : (
        <div className={`bal-budget bal-budget--${level} bal-personal`}>
          <span className="bal-budget__row">
            <span>My shares</span>
            <span className="bal-budget__nums">{formatEGP(spent)} / {formatEGP(limitAmount)}</span>
          </span>
          <div className="bal-bar" role="progressbar" aria-valuenow={Math.min(percent, 100)} aria-valuemin={0} aria-valuemax={100}
            aria-label="Personal budget used">
            <span className="bal-bar__fill" style={{ width: `${Math.min(percent, 100)}%` }} />
          </div>
          {level !== "ok" && (
            <p className="bal-budget__alert">
              ⚠︎ {level === "over" ? `Over your budget (${percent}%)` : `You've reached ${percent}% of your budget`}
            </p>
          )}
          <p className="bal-note">Only you can see this.</p>
        </div>
      )}
    </Card>
  );
}

const shortDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// FR-51: what removing a repayment means for this member. While it waits, the receiver
// rejects it and the payer withdraws it; otherwise it is deleted.
function removal(r, meMembershipId) {
  if (!r.confirmed && r.toId === meMembershipId) {
    return { kind: "reject", button: "Reject", title: "Reject this repayment?", confirm: "Reject repayment", done: "Rejected",
      text: `${r.fromName} says they paid you ${formatEGP(r.amount)}. Reject it if the money didn't arrive.` };
  }
  if (!r.confirmed && r.fromId === meMembershipId) {
    return { kind: "withdraw", button: "Withdraw", title: "Withdraw this repayment?", confirm: "Withdraw repayment", done: "Withdrawn",
      text: `${r.toName} hasn't confirmed it yet. The balances don't change.` };
  }
  return { kind: "delete", button: "Delete", title: "Delete this repayment?", confirm: "Delete repayment", done: "Deleted",
    text: `${r.fromName} paid ${r.toName} ${formatEGP(r.amount)}. ${r.confirmed ? "Their balances will be worked out again without it." : "It hasn't been confirmed, so the balances don't change."}` };
}

// FR-50, FR-51: repayments waiting for the receiver to confirm, then those confirmed.
export function RepaymentList({ title, repayments, meMembershipId, confirming, onConfirm, onRemove }) {
  if (!repayments?.length) return null;
  return (
    <>
      <h3 className="bal-sub">{title}</h3>
      <ul className="bal-list">
        {repayments.map((r) => {
          const what = `the repayment of ${formatEGP(r.amount)} from ${r.fromName} to ${r.toName}`;
          return (
            <li key={r.id} className="bal-row">
              <span>
                {r.fromName} paid {r.toName} <b>{formatEGP(r.amount)}</b>
                <span className="bal-repay__meta"> · {shortDate(r.paidAt)}</span>
              </span>
              {(r.canConfirm || r.canDelete) && (
                <span className="bal-repay__actions">
                  {r.canConfirm && (
                    <button type="button" className="exp-link-btn" disabled={confirming === r.id} onClick={() => onConfirm(r)}
                      aria-label={`Confirm ${what}`}>{confirming === r.id ? "Confirming…" : "Confirm"}</button>
                  )}
                  {r.canDelete && (
                    <button type="button" className="exp-item__delete" onClick={() => onRemove(r)}
                      aria-label={`${removal(r, meMembershipId).button} ${what}`}>{removal(r, meMembershipId).button}</button>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

// The card contents, separate from loading so it's easy to test.
export function BalancesView({ data, meMembershipId, isOrganizer, recording, recordError, onRecord, onRecordOther, confirming, onConfirmRepayment, onRemoveRepayment, onFilter, onEditBudgets, onEditPersonal }) {
  const { balances, suggested, budgets, personal, repayments, waitingRepayments } = data;
  return (
    <>
      {(budgets.length > 0 || isOrganizer) && (
        <Card className="trip-side-card">
          <div className="bal-head">
            <h2 className="trip-card-title">Budgets</h2>
            {isOrganizer && (
              <button type="button" className="exp-link-btn" onClick={onEditBudgets}>
                {budgets.length ? "Edit budgets" : "Set budgets"}
              </button>
            )}
          </div>
          {budgets.length === 0 ? (
            <p className="trip-side-card__text">No budget limits yet.</p>
          ) : (
            <ul className="bal-budgets">
              {budgets.map((b) => (
                <li key={b.id} className={`bal-budget bal-budget--${b.level}`}>
                  <button type="button" className="bal-click" onClick={() => onFilter?.(b.category ? { category: b.category } : {})}
                    aria-label={`Show ${b.category ? categoryLabel(b.category) : "all"} expenses`}>
                    <span className="bal-budget__row">
                      <span>{categoryLabel(b.category)}</span>
                      <span className="bal-budget__nums">{formatEGP(b.spent)} / {formatEGP(b.limitAmount)}</span>
                    </span>
                  </button>
                  <div className="bal-bar" role="progressbar" aria-valuenow={Math.min(b.percent, 100)} aria-valuemin={0} aria-valuemax={100}
                    aria-label={`${categoryLabel(b.category)} budget used`}>
                    <span className="bal-bar__fill" style={{ width: `${Math.min(b.percent, 100)}%` }} />
                  </div>
                  {b.level !== "ok" && (
                    <p className="bal-budget__alert">
                      ⚠︎ {b.level === "over" ? `Over budget (${b.percent}%)` : `Reached ${b.percent}% of its budget`}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {personal && <PersonalBudget personal={personal} onEdit={onEditPersonal} />}

      <Card className="trip-side-card">
        <h2 className="trip-card-title">Balances</h2>
        <ul className="bal-list">
          {balances.map((b) => (
            <li key={b.membershipId}>
              <button type="button" className="bal-row bal-click" onClick={() => onFilter?.({ membershipId: b.membershipId })}
                aria-label={`Show expenses paid or shared by ${b.name}`}>
                <span>{b.name}{b.membershipId === meMembershipId ? " (you)" : ""}</span>
                <span className={`bal-amt ${b.balance > 0 ? "bal-amt--owed" : b.balance < 0 ? "bal-amt--owes" : ""}`}>
                  {b.balance > 0 ? "gets back " : b.balance < 0 ? "owes " : "settled"}
                  {b.balance !== 0 && formatEGP(Math.abs(b.balance))}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <h3 className="bal-sub">Suggested repayments</h3>
        {recordError && <p className="alert" role="alert">{recordError}</p>}
        {suggested.length === 0 ? (
          <p className="trip-side-card__text">Everyone is settled up.</p>
        ) : (
          <ul className="bal-list">
            {suggested.map((t) => {
              const key = `${t.fromId}-${t.toId}`;
              return (
                <li key={key} className="bal-row">
                  <span>
                    {t.fromName} pays {t.toName} <b>{formatEGP(t.amount)}</b>
                    {t.waiting > 0 && <span className="bal-repay__meta"> · {formatEGP(t.waiting)} waiting for {t.toName} to confirm</span>}
                  </span>
                  {t.canRecord === false ? (
                    <span className="bal-repay__meta">{t.fromName} records it once paid</span>
                  ) : t.left === 0 ? null : (
                    <span className="bal-repay__actions">
                      <button type="button" className="exp-link-btn" disabled={recording === key} onClick={() => onRecord(t)}
                        aria-label={`Record that ${t.fromName} paid ${t.toName} ${formatEGP(t.left ?? t.amount)}`}>
                        {recording === key ? "Recording…" : "Record"}
                      </button>
                      <button type="button" className="exp-link-btn" disabled={recording === key} onClick={() => onRecordOther?.(t)}
                        aria-label={`Record a different amount that ${t.fromName} paid ${t.toName}`}>
                        Other amount
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="bal-note">
          Pay each other outside Travio (cash or transfer). The payer then taps Record, and the person who received
          the money confirms it. Only confirmed repayments change the balances.
        </p>
        <RepaymentList title="Waiting for confirmation" repayments={waitingRepayments} meMembershipId={meMembershipId}
          confirming={confirming} onConfirm={onConfirmRepayment} onRemove={onRemoveRepayment} />
        <RepaymentList title="Recorded repayments" repayments={repayments} meMembershipId={meMembershipId}
          onRemove={onRemoveRepayment} />
      </Card>
    </>
  );
}

export default function BalancesCard({ tripId, meMembershipId, isOrganizer, version, onFilter }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState(""); // the balances couldn't be loaded
  const [recording, setRecording] = useState(null);
  const [recordError, setRecordError] = useState(""); // a repayment couldn't be recorded
  const [editingBudgets, setEditingBudgets] = useState(false);
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [partial, setPartial] = useState(null); // the suggestion "Other amount" was selected on
  const [deleting, setDeleting] = useState(null); // the repayment to reject, withdraw or delete, once confirmed
  const [confirming, setConfirming] = useState(null); // id of the repayment being confirmed
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [reloadKey, setReloadKey] = useState(0); // bump to fetch again

  // Fetch when the trip changes, after expense changes (version) or a reload.
  useEffect(() => {
    let current = true;
    api(`/trips/${tripId}/balances`)
      .then((d) => { if (current) { setError(""); setRecordError(""); setData(d); } })
      .catch((err) => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [tripId, version, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);

  async function record(t) {
    setRecording(`${t.fromId}-${t.toId}`);
    setRecordError("");
    try {
      const amount = t.left ?? t.amount;
      const { repayment } = await api(`/trips/${tripId}/repayments`, { method: "POST", body: { fromId: t.fromId, toId: t.toId, amount } });
      toast(recordedText(t, amount, repayment.confirmed));
      reload();
    } catch (err) {
      // Keep the card on screen so Record can be selected again. Refresh it if
      // possible, in case something changed; if that fails too, leave it as it is.
      setRecordError(recordErrorText(err));
      await api(`/trips/${tripId}/balances`).then(setData).catch(() => {});
    } finally {
      setRecording(null);
    }
  }

  async function confirmRepayment(r) {
    setConfirming(r.id);
    setRecordError("");
    try {
      await api(`/trips/${tripId}/repayments/${r.id}/confirm`, { method: "POST" });
      toast(`Confirmed: ${r.fromName} paid ${r.toName} ${formatEGP(r.amount)}`);
      reload();
    } catch (err) {
      setRecordError(err instanceof ApiError && err.status < 500 ? err.message : "Couldn't confirm the repayment. Please try again.");
      await api(`/trips/${tripId}/balances`).then(setData).catch(() => {});
    } finally {
      setConfirming(null);
    }
  }

  async function confirmDelete() {
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await api(`/trips/${tripId}/repayments/${deleting.id}`, { method: "DELETE" });
      toast(`${removal(deleting, meMembershipId).done}: ${deleting.fromName} paid ${deleting.toName} ${formatEGP(deleting.amount)}`);
      setDeleting(null);
      reload();
    } catch (err) {
      setDeleteError(err instanceof ApiError && err.status < 500 ? err.message : "Something went wrong. Please try again.");
    } finally {
      setDeleteBusy(false);
    }
  }

  if (error) {
    return (
      <Card className="trip-side-card">
        <p className="alert" role="alert">{error}</p>
        <button type="button" className="exp-link-btn" onClick={reload}>Try again</button>
      </Card>
    );
  }
  if (!data) return <Card className="trip-side-card"><p className="trip-side-card__text">Loading balances…</p></Card>;
  return (
    <>
      <BalancesView data={data} meMembershipId={meMembershipId} isOrganizer={isOrganizer} recording={recording}
        recordError={recordError} onRecord={record} onFilter={onFilter} onEditBudgets={() => setEditingBudgets(true)}
        onEditPersonal={() => setEditingPersonal(true)} onRecordOther={setPartial}
        confirming={confirming} onConfirmRepayment={confirmRepayment}
        onRemoveRepayment={(r) => { setDeleteError(""); setDeleting(r); }} />
      {partial && (
        <RepaymentDialog tripId={tripId} suggestion={{ ...partial, amount: partial.left ?? partial.amount }} onClose={() => setPartial(null)}
          onSaved={(amount, confirmed) => {
            toast(recordedText(partial, amount, confirmed));
            setPartial(null);
            reload();
          }} />
      )}
      {deleting && (
        <ConfirmDialog
          title={removal(deleting, meMembershipId).title}
          confirmLabel={removal(deleting, meMembershipId).confirm}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
          busy={deleteBusy}
          error={deleteError}
        >
          {removal(deleting, meMembershipId).text}
        </ConfirmDialog>
      )}
      {editingBudgets && (
        <BudgetDialog tripId={tripId} budgets={data.budgets} onClose={() => setEditingBudgets(false)}
          onSaved={() => { setEditingBudgets(false); toast("Budgets saved"); reload(); }} />
      )}
      {editingPersonal && (
        <PersonalBudgetDialog tripId={tripId} limitAmount={data.personal?.limitAmount ?? null} onClose={() => setEditingPersonal(false)}
          onSaved={(personal) => {
            setEditingPersonal(false);
            setData((d) => ({ ...d, personal }));
            toast(personal.limitAmount === null ? "Personal budget removed" : "Personal budget saved");
          }} />
      )}
    </>
  );
}