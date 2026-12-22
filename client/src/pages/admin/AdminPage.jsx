// Admin (Admin.dc.html): UC-31 Monitor system health, UC-30 Review abuse reports
// (members report each other from a trip's Members tab) and UC-29 Manage user
// accounts (search, suspend, restore).
import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import { useAuth } from "../../authContext";
import { Button } from "../../components/Button.jsx";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import Icon from "../../components/Icon.jsx";
import Pill from "../../components/Pill.jsx";
import { reasonLabel } from "../../lib/reports";
import { timeAgo } from "../../lib/format";
import { useToast } from "../../lib/toastContext";
import useTitle from "../../lib/useTitle";
import AdminLayout from "./AdminLayout.jsx";

const STATUS_TEXT = { operational: "Operational", down: "Down", not_connected: "Not set up" };
// Shown under a service that isn't set up, so the admin knows what that means.
const NOT_SET_UP = { email: "Emails are printed in the server terminal. Set SMTP_URL to send them." };
const monthYear = (iso) => new Date(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric" });

function HealthSection() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const check = useCallback(() => {
    setBusy(true);
    api("/admin/health")
      .then((data) => { setHealth(data); setError(""); })
      .catch((err) => setError(err.message))
      .finally(() => setBusy(false));
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(check, [check]);

  return (
    <section id="health" className="admin-sec" aria-labelledby="health-title">
      <div className="admin-sec__head">
        <h2 id="health-title" className="admin-sec__title">System health</h2>
        <div className="admin-sec__aside">
          {health && <span className="admin-muted">Checked {new Date(health.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>}
          <Button variant="outline" size="sm" onClick={check} disabled={busy}>{busy ? "Checking…" : "Check again"}</Button>
        </div>
      </div>
      {error && <p className="alert" role="alert">{error}</p>}
      {health && (
        <ul className="health-grid">
          {health.services.map((s) => (
            <li key={s.id} className={`health-tile health-tile--${s.status}`}>
              <span className="health-tile__name">{s.name}</span>
              <b className="health-tile__status">
                {s.status === "down"
                  ? <Icon name="warning" size={14} strokeWidth={2.4} />
                  : <span className="health-tile__dot" aria-hidden="true" />}
                {STATUS_TEXT[s.status]}
              </b>
              {s.ms !== undefined && <span className="admin-muted">Answered in {s.ms} ms</span>}
              {s.status === "not_connected" && NOT_SET_UP[s.id] && <span className="admin-muted">{NOT_SET_UP[s.id]}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReportsSection({ onChanged }) {
  const toast = useToast();
  const [view, setView] = useState("open"); // "open" | "closed"
  const [data, setData] = useState(null); // { reports, open }
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [suspending, setSuspending] = useState(null); // report awaiting confirmation
  const [actionError, setActionError] = useState("");

  const load = useCallback(() => {
    api(`/admin/reports${view === "closed" ? "?status=closed" : ""}`)
      .then((d) => { setData(d); setError(""); })
      .catch((err) => setError(err.message));
  }, [view]);

  useEffect(load, [load]);

  async function resolve(report, action) {
    setBusyId(report.id);
    setActionError("");
    try {
      const { closed } = await api(`/admin/reports/${report.id}/resolve`, { method: "POST", body: { action } });
      if (action === "suspend") {
        toast(`${report.reported.name} is suspended${closed > 1 ? `. Closed ${closed} reports about them` : ""}`);
        setSuspending(null);
        onChanged();
      } else {
        toast("Report dismissed");
      }
      load();
    } catch (err) {
      if (action === "suspend") setActionError(err.message);
      else toast(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const reports = data?.reports;
  return (
    <section id="reports" className="admin-sec" aria-labelledby="reports-title">
      <div className="admin-sec__head">
        <h2 id="reports-title" className="admin-sec__title">
          Abuse reports{data?.open ? <span className="admin-count">{data.open} open</span> : null}
        </h2>
        <div className="admin-seg" role="group" aria-label="Which reports">
          {[["open", "Open"], ["closed", "Reviewed"]].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id}
              onClick={() => { if (view !== id) { setData(null); setView(id); } }}>{label}</button>
          ))}
        </div>
      </div>
      {error && <p className="alert" role="alert">{error}</p>}
      {reports && reports.length === 0 && (
        <p className="admin-muted">{view === "open" ? "No reports waiting. Members can report someone from a trip's Members tab." : "No reviewed reports yet."}</p>
      )}
      {reports && reports.length > 0 && (
        <ul className="report-list">
          {reports.map((r) => (
            <li key={r.id} className="report-item">
              <div className="report-item__body">
                <div className="report-item__top">
                  <b>{r.reported.name}</b>
                  <span className="admin-muted">{r.reported.email}</span>
                  {r.reported.suspended && <Pill tone="rose">Suspended</Pill>}
                </div>
                <div className="report-item__reason">{reasonLabel(r.reason)}</div>
                {r.details && <p className="report-item__details">{r.details}</p>}
                <div className="admin-muted">
                  Reported by {r.reporter.name}{r.trip ? ` in “${r.trip.name}”` : ""} · {timeAgo(r.createdAt)}
                  {r.status !== "open" && ` · ${r.status === "actioned" ? "Suspended" : "Dismissed"} by ${r.resolvedBy ?? "an administrator"} ${timeAgo(r.resolvedAt)}`}
                </div>
              </div>
              {r.status === "open" && (
                <div className="report-item__actions">
                  <Button variant="outline" size="sm" onClick={() => resolve(r, "dismiss")} disabled={busyId === r.id}>Dismiss</Button>
                  {!r.reported.suspended && (
                    <Button variant="coral" size="sm" onClick={() => { setActionError(""); setSuspending(r); }} disabled={busyId === r.id}>Suspend account</Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {suspending && (
        <ConfirmDialog
          icon="userMinus"
          title={`Suspend ${suspending.reported.name}?`}
          confirmLabel="Suspend account"
          onConfirm={() => resolve(suspending, "suspend")}
          onCancel={() => setSuspending(null)}
          busy={busyId === suspending.id}
          error={actionError}
        >
          They'll be logged out and can't log in until you restore the account. Every open report about them is closed, and the people who reported them are told.
        </ConfirmDialog>
      )}
    </section>
  );
}

function UsersSection({ version }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [suspending, setSuspending] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState("");

  // Search as you type, after a short pause.
  useEffect(() => {
    const q = query.trim();
    const timer = setTimeout(() => {
      api(`/admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`)
        .then((data) => { setUsers(data.users); setError(""); })
        .catch((err) => setError(err.message));
    }, q ? 250 : 0);
    return () => clearTimeout(timer);
  }, [query, version]);

  const replace = (updated) => setUsers((list) => list.map((u) => (u.id === updated.id ? updated : u)));

  async function suspend() {
    setBusyId(suspending.id);
    setActionError("");
    try {
      const { user } = await api(`/admin/users/${suspending.id}/suspend`, { method: "POST" });
      replace(user);
      toast(`${user.name} is suspended`);
      setSuspending(null);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function restore(target) {
    setBusyId(target.id);
    try {
      const { user } = await api(`/admin/users/${target.id}/restore`, { method: "POST" });
      replace(user);
      toast(`${user.name} can log in again`);
    } catch (err) {
      toast(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section id="users" className="admin-sec" aria-labelledby="users-title">
      <div className="admin-sec__head">
        <h2 id="users-title" className="admin-sec__title">User accounts</h2>
        <label className="admin-search">
          <Icon name="search" size={16} strokeWidth={2} />
          <span className="sr-only">Search users</span>
          <input type="search" placeholder="Search name or email" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {error && <p className="alert" role="alert">{error}</p>}
      {users && users.length === 0 && <p className="admin-muted">No accounts match “{query.trim()}”.</p>}
      {users && users.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th scope="col">User</th><th scope="col">Joined</th><th scope="col">Trips</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isAdmin = u.role === "admin";
                return (
                  <tr key={u.id}>
                    <td>
                      <b>{u.name}</b>{u.id === me.id && <span className="admin-muted"> (you)</span>}
                      <div className="admin-muted">{u.email}</div>
                    </td>
                    <td>{monthYear(u.createdAt)}</td>
                    <td>{isAdmin ? "–" : u.tripCount}</td>
                    <td>
                      {isAdmin ? <Pill>Admin</Pill> : u.suspendedAt ? <Pill tone="rose">Suspended</Pill> : <Pill tone="teal">Active</Pill>}
                    </td>
                    <td className="admin-table__action">
                      {!isAdmin && (u.suspendedAt ? (
                        <Button variant="teal" size="sm" onClick={() => restore(u)} disabled={busyId === u.id}>Restore</Button>
                      ) : (
                        <Button variant="coral" size="sm" onClick={() => { setActionError(""); setSuspending(u); }} disabled={busyId === u.id}>Suspend</Button>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {suspending && (
        <ConfirmDialog
          icon="userMinus"
          title={`Suspend ${suspending.name}?`}
          confirmLabel="Suspend account"
          onConfirm={suspend}
          onCancel={() => setSuspending(null)}
          busy={busyId === suspending.id}
          error={actionError}
        >
          They'll be logged out and can't log in until you restore the account. Their trips, expenses and votes stay as they are.
        </ConfirmDialog>
      )}
    </section>
  );
}

export default function AdminPage() {
  useTitle("Admin");
  const [usersVersion, setUsersVersion] = useState(0); // bumped when a report suspends someone
  return (
    <AdminLayout>
      <div className="admin-main__head">
        <span className="mono-label admin-muted">System administrator</span>
        <h1 className="admin-main__title">Admin</h1>
      </div>
      <HealthSection />
      <ReportsSection onChanged={() => setUsersVersion((v) => v + 1)} />
      <UsersSection version={usersVersion} />
    </AdminLayout>
  );
}
