// UC-07 View notifications (FR-10): the bell, its unread count and the list behind it.
// New notifications arrive live (the server tells this user's open tabs); a check every
// minute covers a lost connection.
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { api } from "../api";
import { timeAgo } from "../lib/format";
import Icon from "./Icon.jsx";
import "./NotificationBell.css";

const CHECK_MS = 60000;

export default function NotificationBell() {
  const panelId = useId();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ notifications: [], unread: 0 });
  const [error, setError] = useState("");
  const box = useRef(null);
  const latest = useRef(0); // only the newest load counts, so a slow one can't undo "Mark all as read"

  const load = useCallback(() => {
    const mine = ++latest.current;
    api("/notifications")
      .then((d) => { if (mine === latest.current) { setData(d); setError(""); } })
      .catch((err) => { if (mine === latest.current) setError(err.message); });
  }, []);

  useEffect(() => {
    load();
    const socket = io();
    socket.on("notification:new", load);
    const timer = setInterval(load, CHECK_MS);
    return () => { clearInterval(timer); socket.off(); socket.disconnect(); };
  }, [load]);

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  async function openItem(n) {
    setOpen(false);
    if (!n.read) {
      latest.current++;
      setData((d) => ({ unread: Math.max(0, d.unread - 1), notifications: d.notifications.map((x) => (x.id === n.id ? { ...x, read: true } : x)) }));
      api(`/notifications/${n.id}/read`, { method: "POST" }).catch(() => {});
    }
    if (n.link) navigate(n.link);
  }

  async function readAll() {
    latest.current++;
    setData((d) => ({ unread: 0, notifications: d.notifications.map((x) => ({ ...x, read: true })) }));
    try {
      await api("/notifications/read-all", { method: "POST" });
    } catch (err) {
      setError(err.message);
    }
    load();
  }

  const { notifications, unread } = data;
  return (
    <div className="bell" ref={box}>
      <button type="button" className="bell__button" aria-expanded={open} aria-controls={panelId}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} onClick={() => { setOpen(!open); if (!open) load(); }}>
        <Icon name="bell" size={20} />
        {unread > 0 && <span className="bell__count" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
      </button>

      {open && (
        <div id={panelId} className="bell__panel" role="region" aria-label="Notifications">
          <div className="bell__head">
            <h2 className="bell__title">Notifications</h2>
            {unread > 0 && <button type="button" className="bell__read-all" onClick={readAll}>Mark all as read</button>}
          </div>
          {error && <p className="alert bell__alert" role="alert">{error}</p>}
          {notifications.length === 0 ? (
            <p className="bell__empty">Nothing yet. Invitations, changes to your trips and budget alerts show up here.</p>
          ) : (
            <ul className="bell__list">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button type="button" className={`bell__item${n.read ? "" : " bell__item--unread"}`} onClick={() => openItem(n)}>
                    {!n.read && <span className="bell__dot" aria-label="Unread" />}
                    <span className="bell__text">{n.message}</span>
                    <span className="bell__time">{timeAgo(n.createdAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
