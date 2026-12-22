// Display helpers shared by the pages. Trip dates arrive as ISO strings at UTC
// midnight, so every date helper formats in UTC to avoid shifting a day.

const DAY_MS = 24 * 60 * 60 * 1000;

const weekdayDay = (d) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" });
const month = (d) => d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });

// "Thu 11 – Sat 13 Dec", "Tue 30 Dec – Fri 2 Jan", "Mon 6 – Fri 10 Jul 2027".
// The year is shown when the trip doesn't start this year.
export function formatRange(startIso, endIso, now = new Date()) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const year = start.getUTCFullYear() !== now.getUTCFullYear() ? ` ${end.getUTCFullYear()}` : "";
  if (start.getTime() === end.getTime()) return `${weekdayDay(start)} ${month(start)}${year}`;
  const sameMonth = start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear();
  const left = sameMonth ? weekdayDay(start) : `${weekdayDay(start)} ${month(start)}`;
  return `${left} – ${weekdayDay(end)} ${month(end)}${year}`;
}

const utcDay = (date) => Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / DAY_MS);

// "in 10 days", "tomorrow", "starts today", "happening now"; "" when far off or past.
export function relativeToTrip(startIso, endIso, now = new Date()) {
  const today = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY_MS);
  const start = utcDay(new Date(startIso));
  const end = utcDay(new Date(endIso));
  if (today >= start && today <= end) return start === today ? "starts today" : "happening now";
  const days = start - today;
  if (days === 1) return "tomorrow";
  if (days > 1 && days <= 60) return `in ${days} days`;
  return "";
}

// Local date as "YYYY-MM-DD", for comparing with a trip's end date.
export function todayIso(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// First 3 letters of the destination, uppercased: "Alexandria" → "ALE".
export function cityCode(destination = "") {
  return destination.replace(/[^\p{L}]/gu, "").slice(0, 3).toUpperCase() || "TRP";
}

// Stable 0..(n-1) pick from a trip id, so a trip keeps its colours. A plain
// modulo cycles evenly through the options for consecutive ids.
export function pickFromId(id, n) {
  const k = Math.trunc(Number(id) || 0);
  return ((k % n) + n) % n;
}

export function initials(name = "") {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export const firstName = (name = "") => name.trim().split(/\s+/)[0] || "";

// Money is an Int in piastres.
export const formatEGP = (piastres) => `EGP ${(piastres / 100).toLocaleString()}`;

export function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

// "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago"
export function timeAgo(iso, now = Date.now()) {
  const mins = Math.round((now - new Date(iso)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
