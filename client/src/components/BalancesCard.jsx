// Budget and Balances (SRS Figure 3.7) for the side column of the Expenses tab:
// UC-25 View budget and balances, UC-26 Set budgets (organizer), UC-27 Set personal
// budget (FR-56, seen only by the member), UC-28 Record repayment.
// Selecting a budget or a person filters the expense list (onFilter).
// Reloads whenever `version` changes (after an expense is added, edited or deleted).
import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { useToast } from "../lib/toastContext";
import { categoryLabel, formatEGP } from "../lib/money";
import BudgetDialog from "./BudgetDialog.jsx";
import Card from "./Card.jsx";
import PersonalBudgetDialog from "./PersonalBudgetDialog.jsx";
import "./Expenses.css";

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

// The card contents, separate from loading so it's easy to test.
export function BalancesView({ data, meMembershipId, isOrganizer, recording, recordError, onRecord, onFilter, onEditBudgets, onEditPersonal }) {
  const { balances, suggested, budgets, personal } = data;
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
                  <span>{t.fromName} pays {t.toName} <b>{formatEGP(t.amount)}</b></span>
                  <button type="button" className="exp-link-btn" disabled={recording === key} onClick={() => onRecord(t)}
                    aria-label={`Record that ${t.fromName} paid ${t.toName} ${formatEGP(t.amount)}`}>
                    {recording === key ? "Recording…" : "Record"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="bal-note">Pay each other outside Travio (cash or transfer), then tap Record.</p>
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
      await api(`/trips/${tripId}/repayments`, { method: "POST", body: { fromId: t.fromId, toId: t.toId, amount: t.amount } });
      toast(`Recorded: ${t.fromName} paid ${t.toName} ${formatEGP(t.amount)}`);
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
        onEditPersonal={() => setEditingPersonal(true)} />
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