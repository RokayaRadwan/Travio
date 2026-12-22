// Demo data for showing every feature in one sitting: `npm run seed:demo`.
// It adds six people and four trips, dated around today, next to whatever is
// already in the database. It never touches other data. Running it again
// rebuilds only its own trips (so their dates move to today again) and resets
// its people's passwords, notifications and reports. Run it the day before a demo.
//
// Every account's password is travio123. Log in as nour@travio.test to start:
//   Alexandria by the sea  started yesterday, Nour organizes. Map pins on every day,
//                          an overlap, open/approved/rejected proposals, expenses
//                          with receipts, budgets (Food past its 80% alert),
//                          repayments confirmed and waiting, documents
//   Dahab diving weekend   in 6 weeks, Salma organizes, Nour takes part.
//                          Salma has reported Hany (an open abuse report)
//   Siwa Oasis escape      a past trip, fully settled
//   Luxor and Aswan        Karim emailed Nour an invitation: it's on her Invitations page
// admin@travio.test (from `npm run seed`, made here if missing) reviews the reports.
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const PASSWORD = "travio123";

const PEOPLE = {
  nour: { name: "Nour Kamal", email: "nour@travio.test" },
  omar: { name: "Omar Farouk", email: "omar@travio.test" },
  salma: { name: "Salma Youssef", email: "salma@travio.test" },
  karim: { name: "Karim Adel", email: "karim@travio.test" },
  laila: { name: "Laila Mansour", email: "laila@travio.test" },
  hany: { name: "Hany Said", email: "hany@travio.test" },
};
const TRIPS = ["Alexandria by the sea", "Dahab diving weekend", "Siwa Oasis escape", "Luxor and Aswan"];

// ---------- dates ----------
const toDay = (date) => date.toISOString().slice(0, 10);
const TODAY = toDay(new Date());
function day(offset) {
  const d = new Date(`${TODAY}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return toDay(d);
}
const at = (offset, time = "12:00") => new Date(`${day(offset)}T${time}:00`); // local time, like the app
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000);
const deadlineFor = (d) => new Date(`${d}T00:00:00`); // 00:00 on the proposal's day
const egp = (pounds) => Math.round(pounds * 100);     // money is stored in piastres
const formatEGP = (p) => `EGP ${Math.floor(p / 100).toLocaleString("en-US")}.${String(p % 100).padStart(2, "0")}`;
const dayName = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

// A one-page PDF with a few lines of text, for receipts and trip documents.
function pdf(title, lines) {
  const esc = (t) => t.replace(/[\\()]/g, (c) => `\\${c}`);
  const text = [`BT /F1 18 Tf 40 250 Td (${esc(title)}) Tj ET`,
    ...lines.map((l, i) => `BT /F1 11 Tf 40 ${215 - i * 18} Td (${esc(l)}) Tj ET`)].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const offset = Buffer.byteLength(out);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out);
}
const file = (name, title, lines) => {
  const data = pdf(title, lines);
  return { name, mimeType: "application/pdf", size: data.length, data };
};

// ---------- places (looked up once with the app's place search, so no internet is needed) ----------
const P = {
  mohamedAhmed: ["Mohamed Ahmed Restaurant, Alexandria, Egypt", 31.20016, 29.90061],
  library: ["Bibliotheca Alexandrina, Alexandria, Egypt", 31.20866, 29.90893],
  fishMarket: ["Fish Market, Alexandria, Egypt", 31.20507, 29.88548],
  qaitbay: ["Citadel of Qaitbay, Alexandria, Egypt", 31.21368, 29.88541],
  stanley: ["Stanley Bridge, Alexandria, Egypt", 31.235, 29.94861],
  komElDikka: ["Kom el Deka (Roman stairs), Alexandria, Egypt", 31.19508, 29.90397],
  pompey: ["Archaeological Park & Pompey's Pillar, Alexandria, Egypt", 31.18194, 29.89652],
  catacombs: ["Catacombs of Kom el Shoqafa, Alexandria, Egypt", 31.17839, 29.89305],
  delices: ["Délices, Alexandria, Egypt", 31.20005, 29.89977],
  montazah: ["Montazah, Alexandria, Egypt", 31.28295, 30.02143],
  sanStefano: ["San Stefano, Alexandria, Egypt", 31.24522, 29.96793],
  museum: ["Alexandria National Museum, Alexandria, Egypt", 31.20114, 29.91315],
  misrStation: ["Misr Train Station, Alexandria, Egypt", 31.19336, 29.90676],
  shali: ["Shali Fortress, Siwa, Egypt", 29.20135, 25.51905],
  cleopatra: ["Cleopatra's bath, Matruh, Egypt", 29.19696, 25.5501],
  mountainDead: ["Mountain of the dead, Matruh, Egypt", 29.21129, 25.52482],
  amun: ["Temple of Amun, Matruh, Egypt", 29.20514, 25.54341],
  fatnas: ["Fatnis Island, Matruh, Egypt", 29.19255, 25.47938],
  blueHole: ["Blue Hole, South Sinai, Egypt", 28.5723, 34.53736],
  lighthouse: ["LightHouse, South Sinai, Egypt", 28.53417, 34.51629],
  eelGarden: ["Eel Garden, South Sinai, Egypt", 28.50535, 34.52123],
  mashraba: ["Mashraba, South Sinai, Egypt", 28.49166, 34.51462],
  stCatherine: ["St Catherine's Monastery, South Sinai, Egypt", 28.55598, 33.97564],
  karnak: ["Karnak, Luxor, Egypt", 25.72943, 32.65945],
};
const place = (key) => (key ? { place: P[key][0], lat: P[key][1], lng: P[key][2] } : {});

// ---------- building blocks ----------
let tripRows = {};
let members = {}; // members[trip][person] = membership

async function makeTrip(key, { name, destination, description, start, days, organizer, others, joinedDaysAgo = 20 }) {
  const trip = await prisma.trip.create({
    data: { name, destination, description, startDate: new Date(day(start)), endDate: new Date(day(start + days - 1)),
      createdAt: hoursAgo(24 * (joinedDaysAgo + 1)) },
  });
  tripRows[key] = trip;
  members[key] = {};
  for (const [i, person] of [organizer, ...others].entries()) {
    members[key][person] = await prisma.membership.create({
      data: { tripId: trip.id, userId: people[person].id, role: i === 0 ? "organizer" : "participant",
        joinedAt: hoursAgo(24 * (joinedDaysAgo - i)) },
    });
  }
  return trip;
}

async function activities(key, list) {
  const trip = tripRows[key];
  for (const [dayOffset, startTime, durationMin, name, placeKey, extra = {}] of list) {
    await prisma.activity.create({
      data: { tripId: trip.id, name, day: day(dayOffset), startTime, durationMin, ...place(placeKey), ...extra },
    });
  }
}

// votes: { person: "yes" | "no" }. decided: status for a closed proposal (approved ones get their activity).
async function proposal(key, { by, dayOffset, startTime, durationMin, name, placeKey, reason, votes = {}, decided, decidedHoursAgo = 20 }) {
  const trip = tripRows[key];
  const d = day(dayOffset);
  const p = await prisma.proposal.create({
    data: {
      tripId: trip.id, name, day: d, startTime, durationMin, ...place(placeKey), reason,
      proposedBy: people[by].name, deadline: deadlineFor(d), status: decided || "open",
      decidedAt: decided ? hoursAgo(decidedHoursAgo) : null, createdAt: hoursAgo(decidedHoursAgo + 30),
      votes: { create: Object.entries(votes).map(([person, value]) => ({ membershipId: members[key][person].id, value })) },
    },
  });
  if (decided?.startsWith("approved")) {
    const a = await prisma.activity.create({
      data: { tripId: trip.id, name, day: d, startTime, durationMin, ...place(placeKey), proposedBy: people[by].name },
    });
    await prisma.proposal.update({ where: { id: p.id }, data: { activityId: a.id } });
  }
  return p;
}

// shares: "equal" (among `among`, default everyone) or { person: pounds }
async function expense(key, { paidBy, description, pounds, category, categoryNote, dayOffset, time = "13:00", shares = "equal", among, receipt }) {
  const m = members[key];
  const amount = egp(pounds);
  let split;
  if (shares === "equal") {
    const who = among || Object.keys(m);
    const each = Math.floor(amount / who.length);
    split = who.map((person, i) => [person, i === 0 ? amount - each * (who.length - 1) : each]);
  } else {
    split = Object.entries(shares).map(([person, p]) => [person, egp(p)]);
  }
  if (split.reduce((s, [, a]) => s + a, 0) !== amount) throw new Error(`Shares of ${description} don't add up`);
  return prisma.expense.create({
    data: {
      tripId: tripRows[key].id, paidById: m[paidBy].id, recordedById: m[paidBy].id, description, amount, category,
      categoryNote: categoryNote || null, expenseDate: at(dayOffset, time), createdAt: at(dayOffset, time),
      shares: { create: split.map(([person, a]) => ({ membershipId: m[person].id, amount: a })) },
      receipt: receipt ? { create: receipt } : undefined,
    },
  });
}

async function repayment(key, { from, to, pounds, confirmed, hoursAgo: h = 5 }) {
  const m = members[key];
  return prisma.repayment.create({
    data: { tripId: tripRows[key].id, fromId: m[from].id, toId: m[to].id, amount: egp(pounds),
      paidAt: hoursAgo(h), confirmedAt: confirmed ? hoursAgo(h - 1) : null },
  });
}

async function document(key, by, doc, h = 48) {
  return prisma.document.create({ data: { tripId: tripRows[key].id, uploadedById: members[key][by].id, ...doc, createdAt: hoursAgo(h) } });
}

async function note(person, { trip, type, message, link, h, read = false }) {
  const tripId = trip ? tripRows[trip].id : null;
  return prisma.notification.create({
    data: { userId: people[person].id, tripId, type, message, link: link ?? (tripId ? `/trips/${tripId}` : null),
      createdAt: hoursAgo(h), readAt: read ? hoursAgo(h - 0.5) : null },
  });
}

// ---------- the demo ----------
let people = {};

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  for (const [key, p] of Object.entries(PEOPLE)) {
    people[key] = await prisma.user.upsert({
      where: { email: p.email },
      // Back to a clean state if someone changed it in a previous demo
      update: { name: p.name, passwordHash, role: "user", suspendedAt: null, failedLogins: 0, lockedUntil: null, passwordChangedAt: null },
      create: { name: p.name, email: p.email, passwordHash },
    });
  }
  const admin = await prisma.user.upsert({
    where: { email: "admin@travio.test" },
    update: { role: "admin" },
    create: { name: "Travio Admin", email: "admin@travio.test", passwordHash, role: "admin" },
  });

  // Remove only what an earlier run of this script made
  const ids = Object.values(people).map((u) => u.id);
  const old = await prisma.trip.findMany({
    where: { name: { in: TRIPS }, memberships: { some: { userId: { in: ids }, role: "organizer" } } },
    select: { id: true },
  });
  await prisma.trip.deleteMany({ where: { id: { in: old.map((t) => t.id) } } });
  await prisma.notification.deleteMany({ where: { userId: { in: ids } } });
  await prisma.report.deleteMany({ where: { OR: [{ reporterId: { in: ids } }, { reportedUserId: { in: ids } }] } });
  await prisma.invitation.deleteMany({ where: { sentById: { in: ids } } });

  // ---- Alexandria by the sea: started yesterday (Day 1), five days ----
  await makeTrip("alex", {
    name: "Alexandria by the sea", destination: "Alexandria, Egypt", start: -1, days: 5,
    organizer: "nour", others: ["omar", "salma", "karim"],
    description: "Five days on the Mediterranean: old Alexandria, seafood and the Corniche. Train both ways, one hotel in Raml.",
  });
  await activities("alex", [
    [-1, "09:00", 60, "Breakfast at Mohamed Ahmed", "mohamedAhmed", { notes: "Foul and falafel. Cash only." }],
    [-1, "10:30", 150, "Bibliotheca Alexandrina", "library", { notes: "Book the planetarium show at the desk.", links: "https://www.bibalex.org" }],
    [-1, "13:30", 90, "Lunch at the Fish Market", "fishMarket", { notes: "Pick the fish downstairs, they cook it." }],
    [-1, "15:30", 120, "Qaitbay Citadel", "qaitbay"],
    [-1, "18:30", 90, "Sunset walk to Stanley Bridge", "stanley"],
    [0, "09:30", 90, "Kom el Dikka Roman theatre", "komElDikka"],
    [0, "11:30", 90, "Pompey's Pillar", "pompey"],
    [0, "12:30", 90, "Catacombs of Kom el Shoqafa", "catacombs", { notes: "No photos inside." }], // overlaps Pompey's Pillar
    [0, "15:00", 60, "Coffee and pastries at Délices", "delices"],
    [0, "20:00", 90, "Dinner at the hotel", null, { place: "Hotel restaurant, Raml" }], // typed place: no pin
    [1, "14:00", 90, "Lunch in San Stefano", "sanStefano"],
    [1, "17:00", 120, "Alexandria National Museum", "museum", { links: "https://www.alexandria-museum.org" }],
    [2, "10:00", 120, "Antiques hunting in Attarine market", null, { place: "Attarine, Alexandria" }],
    [3, "11:00", 150, "Train home from Misr Station", "misrStation", { notes: "Spanish train 11:00, coach 4. Tickets in Documents." }],
  ]);
  await proposal("alex", { by: "salma", dayOffset: 1, startTime: "09:30", durationMin: 180, name: "Montazah Palace gardens", placeKey: "montazah",
    reason: "Best morning walk in the city, and the beach inside is calm.", votes: { salma: "yes", omar: "yes", karim: "yes" },
    decided: "approved_by_vote", decidedHoursAgo: 30 });
  await proposal("alex", { by: "karim", dayOffset: 2, startTime: "09:00", durationMin: 600, name: "Day trip to El Alamein",
    reason: "War museum and the north coast beaches.", votes: { karim: "yes", salma: "no" },
    decided: "rejected_by_organizer", decidedHoursAgo: 26 });
  await proposal("alex", { by: "karim", dayOffset: 2, startTime: "16:30", durationMin: 90, name: "Sunset boat ride in the Eastern Harbour", placeKey: "qaitbay",
    reason: "Cheapest way to see the Citadel from the water.", votes: { karim: "yes", salma: "yes", omar: "no" }, decidedHoursAgo: 3 });
  await proposal("alex", { by: "omar", dayOffset: 2, startTime: "20:00", durationMin: 75, name: "Escape room night",
    reason: "Something to do if it rains.", votes: { omar: "yes" }, decidedHoursAgo: 2 });

  await expense("alex", { paidBy: "nour", description: "Hotel, 4 nights", pounds: 8000, category: "accommodation", dayOffset: -9, time: "21:00",
    receipt: file("hotel-booking.pdf", "Hotel booking (demo)", ["4 nights, 2 double rooms", "Guest: Nour Kamal", "Total paid: EGP 8,000.00"]) });
  await expense("alex", { paidBy: "omar", description: "Train tickets, both ways", pounds: 1200, category: "transport", dayOffset: -6, time: "18:00" });
  await expense("alex", { paidBy: "karim", description: "Breakfast at Mohamed Ahmed", pounds: 360, category: "food", dayOffset: -1, time: "10:00" });
  await expense("alex", { paidBy: "nour", description: "Library and Citadel tickets", pounds: 1000, category: "entertainment", dayOffset: -1, time: "10:35",
    shares: { nour: 300, omar: 300, salma: 100, karim: 300 } }); // Salma had a student ticket
  const dinner = file("fish-market-receipt.pdf", "Dinner receipt (demo)", ["Grilled sea bass, calamari, rice, salads", "4 people", "Total: EGP 1,100.00"]);
  await expense("alex", { paidBy: "salma", description: "Dinner at the Fish Market", pounds: 1100, category: "food", dayOffset: -1, time: "15:00", receipt: dinner });
  await expense("alex", { paidBy: "omar", description: "Souvenirs from the souk", pounds: 300, category: "other", categoryNote: "Souvenirs", dayOffset: -1, time: "19:30",
    shares: { omar: 150, salma: 150 } });
  await expense("alex", { paidBy: "nour", description: "Coffee and pastries at Délices", pounds: 280, category: "food", dayOffset: 0, time: "16:00" });
  // Food: 1,740 of 2,000 = 87%, past the 80% alert
  await prisma.budget.createMany({ data: [
    { tripId: tripRows.alex.id, category: null, limitAmount: egp(20000), alertPercent: 80 },
    { tripId: tripRows.alex.id, category: "food", limitAmount: egp(2000), alertPercent: 80 },
    { tripId: tripRows.alex.id, category: "transport", limitAmount: egp(1500), alertPercent: 90 },
  ] });
  await prisma.membership.update({ where: { id: members.alex.salma.id }, data: { personalBudget: egp(3500) } });
  // Balances before repayments: Nour +6,245, Omar -1,685, Salma -1,885, Karim -2,675
  await repayment("alex", { from: "omar", to: "nour", pounds: 1685, confirmed: true, hoursAgo: 20 });
  await repayment("alex", { from: "karim", to: "nour", pounds: 1000, confirmed: false, hoursAgo: 2 });
  await document("alex", "omar", file("Train tickets.pdf", "Train tickets (demo)", [`Cairo - Alexandria, ${dayName(day(-1))} 08:00`, `Alexandria - Cairo, ${dayName(day(3))} 11:00`, "4 passengers, coach 4"]), 140);
  await document("alex", "nour", file("Hotel confirmation.pdf", "Hotel confirmation (demo)", ["Seaside hotel in Raml", `Check in ${dayName(day(-1))}, check out ${dayName(day(3))}`, "2 double rooms, breakfast included"]), 200);
  const lailaInvite = await prisma.invitation.create({ data: { tripId: tripRows.alex.id, token: crypto.randomBytes(32).toString("base64url"), email: PEOPLE.laila.email,
    sentById: people.nour.id, expiresAt: hoursAgo(-24 * 5), createdAt: hoursAgo(48) } });

  // ---- Dahab diving weekend: in six weeks, Salma organizes ----
  await makeTrip("dahab", {
    name: "Dahab diving weekend", destination: "Dahab, Egypt", start: 40, days: 3,
    organizer: "salma", others: ["nour", "karim", "hany"], joinedDaysAgo: 10,
    description: "Two days of diving and one night hike up Mount Sinai.",
  });
  await activities("dahab", [
    [40, "08:00", 240, "Blue Hole dive", "blueHole", { notes: "Bring the dive logs. Max depth 30 m." }],
    [40, "17:00", 60, "Sunset at the Lighthouse", "lighthouse"],
    [41, "09:00", 180, "Eel Garden snorkelling", "eelGarden"],
    [41, "14:00", 120, "Windsurfing lesson in Mashraba", "mashraba"],
    [41, "23:00", 420, "Night hike to St Catherine", "stCatherine", { notes: "Bus leaves at 23:00. Warm jacket!" }],
  ]);
  await expense("dahab", { paidBy: "salma", description: "Dive centre deposit", pounds: 2400, category: "entertainment", dayOffset: -3 });
  await prisma.report.create({ data: {
    reporterId: people.salma.id, reportedUserId: people.hany.id, tripId: tripRows.dahab.id, reason: "spam",
    details: "Keeps adding links to his own dive shop in our trip and messaging everyone to book with him.", createdAt: hoursAgo(6),
  } });

  // ---- Siwa Oasis escape: ten weeks ago, all settled ----
  await makeTrip("siwa", {
    name: "Siwa Oasis escape", destination: "Siwa, Egypt", start: -75, days: 4,
    organizer: "omar", others: ["nour", "salma", "laila"], joinedDaysAgo: 100,
    description: "Desert camp, salt lakes and hot springs.",
  });
  await activities("siwa", [
    [-75, "16:00", 120, "Shali Fortress at sunset", "shali"],
    [-74, "09:00", 120, "Mountain of the Dead tombs", "mountainDead"],
    [-74, "12:00", 90, "Swim at Cleopatra's Spring", "cleopatra"],
    [-73, "10:00", 90, "Temple of the Oracle of Amun", "amun"],
    [-72, "08:00", 480, "Great Sand Sea safari", null, { place: "Great Sand Sea" }],
  ]);
  await proposal("siwa", { by: "laila", dayOffset: -73, startTime: "17:00", durationMin: 90, name: "Sunset on Fatnas Island", placeKey: "fatnas",
    votes: { laila: "yes", nour: "yes", salma: "yes" }, decided: "approved_by_vote", decidedHoursAgo: 24 * 76 });
  await proposal("siwa", { by: "salma", dayOffset: -72, startTime: "20:00", durationMin: 120, name: "Stargazing camp night",
    votes: { salma: "yes", omar: "no", nour: "no", laila: "no" }, decided: "rejected_by_vote", decidedHoursAgo: 24 * 73 });
  await expense("siwa", { paidBy: "omar", description: "Desert camp, 3 nights", pounds: 4800, category: "accommodation", dayOffset: -90 });
  await expense("siwa", { paidBy: "nour", description: "Safari jeep and guide", pounds: 2400, category: "transport", dayOffset: -72 });
  // Balances: Omar +3,000, Nour +600, Salma -1,800, Laila -1,800; all repaid
  await repayment("siwa", { from: "salma", to: "omar", pounds: 1800, confirmed: true, hoursAgo: 24 * 70 });
  await repayment("siwa", { from: "laila", to: "omar", pounds: 1200, confirmed: true, hoursAgo: 24 * 69 });
  await repayment("siwa", { from: "laila", to: "nour", pounds: 600, confirmed: true, hoursAgo: 24 * 69 });

  // ---- Luxor and Aswan: Karim emailed Nour an invitation ----
  await makeTrip("luxor", {
    name: "Luxor and Aswan", destination: "Luxor, Egypt", start: 60, days: 6,
    organizer: "karim", others: ["laila"], joinedDaysAgo: 4,
    description: "Sleeper train down, Nile felucca between the temples.",
  });
  await activities("luxor", [[60, "07:00", 240, "Karnak Temple", "karnak"]]);
  const luxorInvite = await prisma.invitation.create({ data: { tripId: tripRows.luxor.id, token: crypto.randomBytes(32).toString("base64url"),
    email: PEOPLE.nour.email, sentById: people.karim.id, expiresAt: hoursAgo(-24 * 6), createdAt: hoursAgo(20) } });

  // ---- A report the admin already dismissed (Reviewed tab) ----
  await prisma.report.create({ data: {
    reporterId: people.karim.id, reportedUserId: people.omar.id, tripId: tripRows.siwa.id, reason: "other",
    details: "Didn't pay his share for days.", status: "dismissed", resolvedById: admin.id,
    createdAt: hoursAgo(24 * 72), resolvedAt: hoursAgo(24 * 71),
  } });

  // ---- The bell ----
  const alex = "Alexandria by the sea";
  await note("nour", { type: "invited", message: `Karim Adel invited you to “Luxor and Aswan”`, link: `/join/${luxorInvite.token}`, h: 20 });
  await note("nour", { trip: "alex", type: "repayment_recorded", message: `Karim Adel recorded paying you ${formatEGP(egp(1000))}. Confirm it on the Expenses tab`, h: 2 });
  await note("nour", { trip: "alex", type: "proposal_created", message: `Omar Farouk proposed Escape room night on ${dayName(day(2))} in “${alex}”. Vote before ${dayName(day(2))} 00:00`, h: 2 });
  await note("nour", { trip: "alex", type: "proposal_created", message: `Karim Adel proposed Sunset boat ride in the Eastern Harbour on ${dayName(day(2))} in “${alex}”. Vote before ${dayName(day(2))} 00:00`, h: 3 });
  for (const person of ["nour", "omar", "salma", "karim"]) {
    await note(person, { trip: "alex", type: "budget_alert", message: `Food has reached 87% of its budget in “${alex}”`, h: 6, read: person === "omar" });
  }
  await note("nour", { trip: "alex", type: "expense_added", message: `Salma Youssef added Dinner at the Fish Market (${formatEGP(egp(1100))}) in “${alex}”: your share is ${formatEGP(egp(275))}`, h: 26, read: true });
  await note("nour", { trip: "alex", type: "proposal_decided", message: `Montazah Palace gardens was approved by vote and added to the itinerary of “${alex}”`, h: 30, read: true });
  await note("nour", { trip: "alex", type: "member_joined", message: `Karim Adel joined “${alex}”`, h: 24 * 17, read: true });
  await note("omar", { trip: "alex", type: "repayment_confirmed", message: `Nour Kamal confirmed your repayment of ${formatEGP(egp(1685))}`, h: 19, read: true });
  await note("salma", { trip: "alex", type: "proposal_decided", message: `Montazah Palace gardens was approved by vote and added to the itinerary of “${alex}”`, h: 30 });
  await note("karim", { trip: "alex", type: "proposal_decided", message: `Day trip to El Alamein was rejected by the organizer in “${alex}”`, h: 26 });
  await note("karim", { type: "report_reviewed", message: "We reviewed your report about Omar Farouk and took no action this time. Thank you for telling us.", h: 24 * 71, read: true });
  await note("laila", { type: "invited", message: `Nour Kamal invited you to “${alex}”`, link: `/join/${lailaInvite.token}`, h: 48 });

  console.log("Demo data ready (password travio123 for everyone):");
  console.log("  nour@travio.test   organizer of “Alexandria by the sea” (started yesterday), invited to “Luxor and Aswan”");
  console.log("  salma@travio.test  organizer of “Dahab diving weekend”, reported Hany");
  console.log("  omar@travio.test, karim@travio.test, laila@travio.test, hany@travio.test");
  console.log("  admin@travio.test  one open abuse report, one reviewed");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
