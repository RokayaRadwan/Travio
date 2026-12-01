// Test data shared by the whole team. Safe to run more than once.
//   organizer@travio.test / travio123  — organizer of "Alexandria weekend"
//   participant@travio.test / travio123 — participant in the same trip
const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function upsertUser(name, email, passwordHash) {
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { name, email, passwordHash },
  });
}

async function main() {
  const passwordHash = await bcrypt.hash("travio123", 10);
  const organizer = await upsertUser("Test Organizer", "organizer@travio.test", passwordHash);
  const participant = await upsertUser("Test Participant", "participant@travio.test", passwordHash);

  let trip = await prisma.trip.findFirst({ where: { name: "Alexandria weekend" } });
  if (!trip) {
    trip = await prisma.trip.create({
      data: {
        name: "Alexandria weekend",
        destination: "Alexandria",
        startDate: new Date("2026-12-18"),
        endDate: new Date("2026-12-20"),
      },
    });
  }

  for (const [user, role] of [[organizer, "organizer"], [participant, "participant"]]) {
    await prisma.membership.upsert({
      where: { tripId_userId: { tripId: trip.id, userId: user.id } },
      update: { role },
      create: { tripId: trip.id, userId: user.id, role },
    });
  }

  console.log(`Seeded trip #${trip.id} with organizer@travio.test and participant@travio.test (password: travio123)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
