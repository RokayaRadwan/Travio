// Budget and Balances (SRS Figure 3.7) for the side column of the Expenses tab:
// UC-25 View budget and balances, UC-28 Record repayment.
// Reloads whenever `version` changes (after an expense is added or deleted).
import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useToast } from "../lib/toastContext";
import { categoryLabel, formatEGP } from "../lib/money";
import Card from "./Card.jsx";
import "./Expenses.css";

// The card contents, separate from loading so it's easy to test.
export function BalancesView({ data, meMembershipId, recording, onRecord }) {
  const { balances, suggested, budgets } = data;
  return (
    <>
      {budgets.length > 0 && (
        <Card className="trip-side-card">
          <h2 className="trip-card-title">Budgets</h2>
          <ul className="bal-budgets">
            {budgets.map((b) => (
              <li key={b.id} className={`bal-budget bal-budget--${b.level}`}>
                <div className="bal-budget__row">
                  <span>{categoryLabel(b.category)}</span>
                  <span className="bal-budget__nums">{formatEGP(b.spent)} / {formatEGP(b.limitAmount)}</span>
                </div>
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
        </Card>
      )}

      <Card className="trip-side-card">
        <h2 className="trip-card-title">Balances</h2>
        <ul className="bal-list">
          {balances.map((b) => (
            <li key={b.membershipId} className="bal-row">
              <span>{b.name}{b.membershipId === meMembershipId ? " (you)" : ""}</span>
              <span className={`bal-amt ${b.balance > 0 ? "bal-amt--owed" : b.balance < 0 ? "bal-amt--owes" : ""}`}>
                {b.balance > 0 ? "gets back " : b.balance < 0 ? "owes " : "settled"}
                {b.balance !== 0 && formatEGP(Math.abs(b.balance))}
              </span>
            </li>
          ))}
        </ul>

        <h3 className="bal-sub">Suggested repayments</h3>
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

export default function BalancesCard({ tripId, meMembershipId, version, onChanged }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(null);

  const load = useCallback(() => {
    api(`/trips/${tripId}/balances`).then(setData).catch((err) => setError(err.message));
  }, [tripId]);

  useEffect(load, [load, version]);

  async function record(t) {
    setRecording(`${t.fromId}-${t.toId}`);
    setError("");
    try {
      await api(`/trips/${tripId}/repayments`, { method: "POST", body: { fromId: t.fromId, toId: t.toId, amount: t.amount } });
      toast(`Recorded: ${t.fromName} paid ${t.toName} ${formatEGP(t.amount)}`);
      load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setRecording(null);
    }
  }

  if (error) return <Card className="trip-side-card"><p className="alert" role="alert">{error}</p></Card>;
  if (!data) return <Card className="trip-side-card"><p className="trip-side-card__text">Loading balances…</p></Card>;
  return <BalancesView data={data} meMembershipId={meMembershipId} recording={recording} onRecord={record} />;
}