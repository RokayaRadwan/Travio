// Promotes an existing account to system administrator (UC-29 to UC-31).
//   npm run make-admin -- someone@example.com
// There is deliberately no way to become an admin from the app itself.
// Admin accounts use the admin area only and don't take part in trips.
require("dotenv").config({ quiet: true });
const { PrismaClient } = require("@prisma/client");

const email = (process.argv[2] || "").trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run make-admin -- <email>");
  process.exit(1);
}

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findUnique({ where: { email }, include: { _count: { select: { memberships: true } } } });
  if (!user) {
    console.error(`No account uses ${email}. Register it first, then run this again.`);
    process.exitCode = 1;
    return;
  }
  if (user.role === "admin") {
    console.log(`${email} is already an administrator.`);
    return;
  }
  await prisma.user.update({ where: { id: user.id }, data: { role: "admin" } });
  console.log(`${email} is now an administrator. They'll see the admin area next time a page loads.`);
  if (user._count.memberships > 0) {
    console.log(`Note: this account is in ${user._count.memberships} trip(s). Admins don't use trips, so those memberships are left as they are but won't be shown.`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
