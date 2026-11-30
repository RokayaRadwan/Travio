const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

prisma.trip
  .create({
    data: {
      name: "Alexandria weekend",
      destination: "Alexandria",
      startDate: new Date("2026-11-14"),
      endDate: new Date("2026-11-16"),
    },
  })
  .then(() => console.log("Seeded"))
  .finally(() => prisma.$disconnect());
