// Jana: demo data for proposals and voting.
// Creates a trip in the future, because activities must be proposed at least one day ahead.
// Run once with: node prisma/seed-jana.js
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.trip.findFirst({ where: { name: "Dahab diving trip" } });
  if (existing) {
    console.log("Dahab diving trip already exists");
    return;
  }
  await prisma.trip.create({
    data: {
      name: "Dahab diving trip",
      destination: "Dahab",
      startDate: new Date("2026-12-20"),
      endDate: new Date("2026-12-23"),
      activities: {
        create: [
          { name: "Check in, Dahab Paradise hotel", day: "2026-12-20", startTime: "14:00", durationMin: 60 },
          { name: "Blue Hole snorkelling", day: "2026-12-21", startTime: "09:00", durationMin: 180, place: "Blue Hole, Dahab" },
        ],
      },
    },
  });
  console.log("Seeded Dahab diving trip");
}

main().finally(() => prisma.$disconnect());