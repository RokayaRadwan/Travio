// Place search for activities (FR-24), using OpenStreetMap's Nominatim service.
// No API key, but its usage policy allows at most one request a second from
// the whole app and asks for an app name in the User-Agent, so every search
// goes through one queue here, and answers are kept for a day.
// NOMINATIM_URL can point at another Nominatim server (tests use a fake one).

const BASE = () => process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org";
const HEADERS = { "User-Agent": "Travio/1.0 (student trip planner)", "Accept-Language": "en" };
const GAP_MS = 1100;   // a bit over one second between requests
const MAX_WAITING = 5; // more than this and new searches are turned away (429)
const DAY_MS = 24 * 60 * 60 * 1000;

const cache = new Map(); // key -> { at, value }
let queue = Promise.resolve();
let lastRequest = 0;
let waiting = 0;

class BusyError extends Error {}

// Runs fn after the previous request, at least GAP_MS after it started
function throttled(fn) {
  if (waiting >= MAX_WAITING) return Promise.reject(new BusyError("busy"));
  waiting++;
  const run = queue.then(async () => {
    const wait = lastRequest + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastRequest = Date.now();
    waiting--;
    return fn();
  });
  queue = run.catch(() => {});
  return run;
}

async function cached(key, load) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < DAY_MS) return hit.value;
  const value = await throttled(load);
  if (cache.size > 500) cache.delete(cache.keys().next().value); // drop the oldest
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function nominatim(path, params) {
  const url = `${BASE()}${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Nominatim answered ${res.status}`);
  return res.json();
}

// "Citadel of Qaitbay, Qaitbay Citadel Street, Al Sayala East, Alexandria, 21556, Egypt"
// -> "Citadel of Qaitbay, Alexandria, Egypt": the name, then the city and country
function shortLabel(displayName) {
  const parts = displayName.split(",").map((p) => p.trim()).filter((p) => p && !/^\d[\d -]*$/.test(p));
  const label = [...new Set([parts[0], ...parts.slice(-2)])].join(", ");
  return label.slice(0, 200);
}

// The trip's destination as a box, so places near it come first (it doesn't hide others)
async function areaOf(near) {
  const key = `area:${near.toLowerCase()}`;
  const found = await cached(key, () => nominatim("/search", { q: near, format: "jsonv2", limit: 1 }));
  const box = found[0]?.boundingbox?.map(Number); // [south, north, west, east]
  return box && box.every(Number.isFinite) ? `${box[2]},${box[1]},${box[3]},${box[0]}` : null;
}

async function searchPlaces(q, near) {
  const viewbox = near ? await areaOf(near).catch(() => null) : null;
  const key = `q:${q.toLowerCase()}|${viewbox || ""}`;
  const params = { q, format: "jsonv2", limit: 6 };
  if (viewbox) params.viewbox = viewbox;
  const found = await cached(key, () => nominatim("/search", params));

  const seen = new Set();
  const places = [];
  for (const r of found) {
    const lat = Number(r.lat);
    const lng = Number(r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const label = shortLabel(r.display_name || "");
    if (!label || seen.has(label)) continue;
    seen.add(label);
    places.push({ label, address: r.display_name, lat, lng });
  }
  return places;
}

// For the admin's system health page (UC-31)
async function checkPlaces() {
  const started = Date.now();
  try {
    const res = await fetch(`${BASE()}/status`, { headers: HEADERS, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return { status: "down" };
    return { status: "operational", ms: Date.now() - started };
  } catch {
    return { status: "down" };
  }
}

module.exports = { searchPlaces, checkPlaces, shortLabel, BusyError };
