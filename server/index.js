require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/trips", async (req, res) => {
  const trips = await prisma.trip.findMany();
  res.json(trips);
});

app.post("/api/trips", async (req, res) => {
  const { name, destination, startDate, endDate } = req.body;
  if (!name || !destination || new Date(endDate) < new Date(startDate)) {
    return res.status(400).json({ error: "Invalid trip data" });
  }
  const trip = await prisma.trip.create({
    data: { name, destination, startDate: new Date(startDate), endDate: new Date(endDate) },
  });
  res.status(201).json(trip);
});

app.listen(3000, () => console.log("API running on http://localhost:3000"));