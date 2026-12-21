// Test data shared by the whole team. Safe to run more than once.
// "Alexandria weekend" always starts at least a day in the future, so proposals can
// still be made for it: once it has started, running the seed again moves it to a
// week from today, with its activities and proposals.
//   organizer@travio.test / travio123  — organizer of "Alexandria weekend"
//   participant@travio.test / travio123 — participant in the same trip
//   admin@travio.test / travio123       — system administrator (admin area only)
const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

let prisma;

// Days are "YYYY-MM-DD" strings, as in Activity.day and Proposal.day.
const toDay = (date) => date.toISOString().slice(0, 10);
function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return toDay(d);
}
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

// The sample trip starts a week from today and lasts three days (Day 1 to Day 3).
const sampleStart = (today = new Date()) => addDays(toDay(today), 7);
// It needs moving once it has started, because proposals must be at least a day ahead.
const hasStarted = (trip, today = new Date()) => toDay(trip.startDate) <= toDay(today);
// 00:00 on the activity's day, as the app sets it (local time).
const deadlineFor = (day) => new Date(`${day}T00:00:00`);

// Moves the trip and everything planned on it by the same number of days. The
// sample proposal is opened again (its approved activity removed), so it can be
// voted on and decided in the demo.
async function moveTrip(trip, start) {
  const shift = daysBetween(toDay(trip.startDate), start);
  await prisma.$transaction(async (tx) => {
    await tx.trip.update({
      where: { id: trip.id },
      data: { startDate: new Date(start), endDate: new Date(addDays(toDay(trip.endDate), shift)) },
    });
    for (const a of await tx.activity.findMany({ where: { tripId: trip.id } })) {
      await tx.activity.update({ where: { id: a.id }, data: { day: addDays(a.day, shift) } });
    }
    for (const p of await tx.proposal.findMany({ where: { tripId: trip.id } })) {
      const day = addDays(p.day, shift);
      const data = { day, deadline: deadlineFor(day) };
      if (p.name === SAMPLE_PROPOSAL && p.status !== "open") {
        if (p.activityId) await tx.activity.deleteMany({ where: { id: p.activityId } });
        Object.assign(data, { status: "open", decidedAt: null, activityId: null });
      }
      await tx.proposal.update({ where: { id: p.id }, data });
    }
  });
  return shift;
}

const SAMPLE_PROPOSAL = "Sunset boat ride";

async function upsertUser(name, email, passwordHash) {
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { name, email, passwordHash },
  });
}

async function main() {
  prisma = new PrismaClient();
  const passwordHash = await bcrypt.hash("travio123", 10);
  const organizer = await upsertUser("Test Organizer", "organizer@travio.test", passwordHash);
  const participant = await upsertUser("Test Participant", "participant@travio.test", passwordHash);
  // System administrator for the admin area (UC-29 to UC-31); not a member of any trip.
  await prisma.user.upsert({
    where: { email: "admin@travio.test" },
    update: { role: "admin" },
    create: { name: "Travio Admin", email: "admin@travio.test", passwordHash, role: "admin" },
  });

  const start = sampleStart();
  const [day1, day2, day3] = [start, addDays(start, 1), addDays(start, 2)];
  let trip = await prisma.trip.findFirst({ where: { name: "Alexandria weekend" } });
  if (!trip) {
    trip = await prisma.trip.create({
      data: { name: "Alexandria weekend", destination: "Alexandria", startDate: new Date(day1), endDate: new Date(day3) },
    });
  } else if (hasStarted(trip)) {
    const shift = await moveTrip(trip, start);
    console.log(`Moved "Alexandria weekend" ${shift} days later, to start on ${start}`);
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
        { tripId: trip.id, name: "Breakfast at Mohamed Ahmed", day: day1, startTime: "09:00", durationMin: 60, place: "Downtown, Alexandria" },
        { tripId: trip.id, name: "Bibliotheca Alexandrina", day: day1, startTime: "10:30", durationMin: 150, place: "Shatby", notes: "Book the planetarium show at the desk.", links: "https://www.bibalex.org" },
        { tripId: trip.id, name: "Qaitbay Citadel", day: day1, startTime: "14:00", durationMin: 120, place: "Anfoushi" },
        { tripId: trip.id, name: "Fish market lunch at Kadoura", day: day1, startTime: "14:30", durationMin: 90, place: "Bahary" },
        { tripId: trip.id, name: "Sunset walk on the Corniche", day: day2, startTime: "17:00", durationMin: 120, place: "Stanley Bridge" },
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
        name: SAMPLE_PROPOSAL,
        day: day3,
        startTime: "16:00",
        durationMin: 90,
        place: "Eastern Harbour",
        reason: "Cheapest way to see the Citadel from the water.",
        proposedBy: participant.name,
        deadline: deadlineFor(day3),
        votes: { create: { membershipId: participantMembership.id, value: "yes" } },
      },
    });
  }

  console.log(`Seeded trip #${trip.id} with organizer@travio.test and participant@travio.test (password: travio123), admin@travio.test is the administrator`);
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma?.$disconnect());
}

module.exports = { addDays, daysBetween, sampleStart, hasStarted };
