// Place search for the activity form (FR-24): GET /api/places?q=citadel&near=Alexandria
// near is the trip's destination; places there come first. Logged-in users only.
const express = require("express");
const requireAuth = require("../middleware/requireAuth");
const { searchPlaces, BusyError } = require("../lib/places");

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  const q = String(req.query.q || "").trim();
  const near = String(req.query.near || "").trim().slice(0, 100);
  if (q.length < 2 || q.length > 100) {
    return res.status(400).json({ error: "Type 2 to 100 characters to search for a place" });
  }
  try {
    res.json({ places: await searchPlaces(q, near) });
  } catch (err) {
    if (err instanceof BusyError) {
      return res.status(429).json({ error: "Lots of searches right now. Wait a moment and try again." });
    }
    console.error("Place search failed:", err.message);
    res.status(502).json({ error: "Place search isn't available right now. You can still type the place." });
  }
});

module.exports = router;
