// Test data shared by the whole team. Safe to run more than once.
//   organizer@travio.test / travio123  — organizer of "Alexandria weekend"
//   participant@travio.test / travio123 — participant in the same trip
//   admin@travio.test / travio123       — system administrator (admin area only)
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
  // System administrator for the admin area (UC-29 to UC-31); not a member of any trip.
  await prisma.user.upsert({
    where: { email: "admin@travio.test" },
    update: { role: "admin" },
    create: { name: "Travio Admin", email: "admin@travio.test", passwordHash, role: "admin" },
  });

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
      update: { role, removedAt: null }, // back in the trip if someone removed them while testing
      create: { tripId: trip.id, userId: user.id, role },
    });
  }

  // Jana's itinerary demo data: a few activities (two overlap, to show the
  // warning) and one open proposal with a vote. Only added once.
  if ((await prisma.activity.count({ where: { tripId: trip.id } })) === 0) {
    await prisma.activity.createMany({
      data: [
        { tripId: trip.id, name: "Breakfast at Mohamed Ahmed", day: "2026-12-18", startTime: "09:00", durationMin: 60, place: "Downtown, Alexandria" },
        { tripId: trip.id, name: "Bibliotheca Alexandrina", day: "2026-12-18", startTime: "10:30", durationMin: 150, place: "Shatby", notes: "Book the planetarium show at the desk.", links: "https://www.bibalex.org" },
        { tripId: trip.id, name: "Qaitbay Citadel", day: "2026-12-18", startTime: "14:00", durationMin: 120, place: "Anfoushi" },
        { tripId: trip.id, name: "Fish market lunch at Kadoura", day: "2026-12-18", startTime: "14:30", durationMin: 90, place: "Bahary" },
        { tripId: trip.id, name: "Sunset walk on the Corniche", day: "2026-12-19", startTime: "17:00", durationMin: 120, place: "Stanley Bridge" },
      ],
    });
  }
  if ((await prisma.proposal.count({ where: { tripId: trip.id } })) === 0) {
    const participantMembership = await prisma.membership.findUnique({
      where: { tripId_userId: { tripId: trip.id, userId: participant.id } },
    });
    await prisma.proposal.create({
      data: {
        tripId: trip.id,
        name: "Sunset boat ride",
        day: "2026-12-20",
        startTime: "16:00",
        durationMin: 90,
        place: "Eastern Harbour",
        reason: "Cheapest way to see the Citadel from the water.",
        proposedBy: participant.name,
        deadline: new Date("2026-12-20T00:00:00"),
        votes: { create: { membershipId: participantMembership.id, value: "yes" } },
      },
    });
  }

  console.log(`Seeded trip #${trip.id} with organizer@travio.test and participant@travio.test (password: travio123), admin@travio.test is the administrator`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
