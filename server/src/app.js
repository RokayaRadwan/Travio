// Builds the Express app. index.js starts it; tests can import it directly.
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const authRoutes = require("./routes/auth");
const accountRoutes = require("./routes/account");
const tripRoutes = require("./routes/trips");
const invitationRoutes = require("./routes/invitations");
const activityRoutes = require("./routes/activities");
const proposalRoutes = require("./routes/proposals");
const documentRoutes = require("./routes/documents");
const expenseRoutes = require("./routes/expenses");
const adminRoutes = require("./routes/admin");
const notificationRoutes = require("./routes/notifications");
const placeRoutes = require("./routes/places");

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/account", accountRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/invitations", invitationRoutes);
// Jana: /api/trips/:tripId/itinerary, /activities, /proposals and /api/activities/:id, /api/proposals/:id
app.use("/api", activityRoutes);
app.use("/api", proposalRoutes);
app.use("/api/trips/:tripId/documents", documentRoutes);
app.use("/api/trips/:tripId", expenseRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/places", placeRoutes);
// System administrator (UC-29, UC-31)
app.use("/api/admin", adminRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Express 5 sends errors thrown in async routes here.
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body is not valid JSON" });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side. Please try again." });
});

module.exports = app;
