// Place search (FR-24): GET /api/places asks Nominatim through one queue, at most
// one request a second, and keeps answers. A fake Nominatim server stands in.
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");
const { getSecret, COOKIE_NAME } = require("../src/lib/session");

const ME = { id: 7, name: "Salma", email: "salma@travio.test", role: "user", suspendedAt: null, passwordChangedAt: null };

const ALEXANDRIA = { lat: "31.2", lon: "29.9", display_name: "Alexandria, Egypt", boundingbox: ["30.9", "31.4", "29.6", "30.2"] };
const CITADEL = {
  lat: "31.2136787", lon: "29.8854132",
  display_name: "Citadel of Qaitbay, Qaitbay Citadel Street, Al Sayala East, Alexandria, 21556, Egypt",
};

// The fake Nominatim: records each request and when it came
const calls = [];
let failNext = false;
const nominatim = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  calls.push({ at: Date.now(), path: url.pathname, q: url.searchParams.get("q"), viewbox: url.searchParams.get("viewbox"), ua: req.headers["user-agent"] });
  if (failNext) { failNext = false; res.statusCode = 503; return res.end(); }
  res.setHeader("Content-Type", "application/json");
  if (url.searchParams.get("q") === "Alexandria, Egypt") return res.end(JSON.stringify([ALEXANDRIA]));
  // the same place twice (OSM has a way and a relation for it): listed once
  res.end(JSON.stringify([CITADEL, { ...CITADEL }, { lat: "x", lon: "y", display_name: "Broken" }]));
});

let app;
test.before(async () => {
  await new Promise((r) => nominatim.listen(0, r));
  process.env.NOMINATIM_URL = `http://localhost:${nominatim.address().port}`;
  const dbPath = require.resolve("../src/db");
  const srcDir = require("node:path").dirname(dbPath);
  for (const file of Object.keys(require.cache)) if (file.startsWith(srcDir)) delete require.cache[file];
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true,
    exports: { user: { findUnique: async ({ where }) => (where.id === ME.id ? ME : null) } } };
  app = require("../src/app").listen(0);
});
test.after(() => {
  delete process.env.NOMINATIM_URL;
  app.closeAllConnections(); app.close(); nominatim.close();
});

async function search(query, { loggedIn = true } = {}) {
  const res = await fetch(`http://localhost:${app.address().port}/api/places?${new URLSearchParams(query)}`, {
    headers: loggedIn ? { cookie: `${COOKIE_NAME}=${jwt.sign({ sub: String(ME.id) }, getSecret())}` } : {},
  });
  return { status: res.status, body: await res.json() };
}

test("short labels keep the name, city and country", () => {
  const { shortLabel } = require("../src/lib/places");
  assert.equal(shortLabel(CITADEL.display_name), "Citadel of Qaitbay, Alexandria, Egypt");
  assert.equal(shortLabel("Alexandria, Egypt"), "Alexandria, Egypt");
});

test("GET /places: login and 2 to 100 characters", async () => {
  assert.equal((await search({ q: "cit" }, { loggedIn: false })).status, 401);
  assert.equal((await search({ q: "c" })).status, 400);
  assert.equal((await search({ q: "x".repeat(101) })).status, 400);
  assert.equal(calls.length, 0);
});

test("GET /places: places near the trip first, one request a second, answers kept", async () => {
  const res = await search({ q: "citadel", near: "Alexandria, Egypt" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.places, [
    { label: "Citadel of Qaitbay, Alexandria, Egypt", address: CITADEL.display_name, lat: 31.2136787, lng: 29.8854132 },
  ]);
  // first the destination's box, then the search inside it
  assert.deepEqual(calls.map((c) => c.q), ["Alexandria, Egypt", "citadel"]);
  assert.equal(calls[1].viewbox, "29.6,31.4,30.2,30.9");
  assert.ok(calls[1].at - calls[0].at >= 1000, "waits a second between requests");
  assert.match(calls[0].ua, /^Travio\//);

  // the same search again comes from memory
  assert.equal((await search({ q: "Citadel", near: "Alexandria, Egypt" })).status, 200);
  assert.equal(calls.length, 2);
});

test("GET /places: if Nominatim fails, say so (the place can still be typed)", async () => {
  failNext = true;
  const res = await search({ q: "lighthouse" });
  assert.equal(res.status, 502);
  assert.match(res.body.error, /still type the place/);
});
