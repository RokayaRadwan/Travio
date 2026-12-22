// Jana's date/time helpers and empty form, moved out of ActivityForm.jsx so
// that file only exports a component (needed for fast refresh).

export const EMPTY_FORM = {
  name: "", day: "", startTime: "", durationMin: "", place: "", lat: null, lng: null, notes: "", links: "", reason: "",
};

// "2026-11-14" -> "Sat 14 Nov"
export function dayLabel(day) {
  return new Date(day + "T00:00:00Z").toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
  });
}

// 90 -> "1 h 30 min"
export function durationLabel(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} h`;
  return `${m} min`;
}

// "09:00" + 60 -> "10:00" (the end time shown under the start time)
export function endTime(startTime, durationMin) {
  const [hh, mm] = startTime.split(":").map(Number);
  const end = hh * 60 + mm + durationMin;
  return `${String(Math.floor(end / 60) % 24).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
}

// Links are stored one per line.
export const linkList = (links) => (links || "").split("\n").map((l) => l.trim()).filter(Boolean);
export const shortLink = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

// Every day of the trip as "YYYY-MM-DD", start to end inclusive (same as the server's tripDays).
export function tripDays(startIso, endIso) {
  const days = [];
  const current = new Date(startIso.slice(0, 10) + "T00:00:00Z");
  const last = new Date(endIso.slice(0, 10) + "T00:00:00Z");
  while (current <= last) {
    days.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return days;
}
