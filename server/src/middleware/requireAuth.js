// TEMPORARY STUB so Jana and Rokaya can build their routes before login exists.
// Every request is treated as the seeded test user (run `npm run seed` first).
// Will be replaced by the real JWT check — same name, same req.user shape.
const prisma = require("../db");

async function requireAuth(req, res, next) {
  const user = await prisma.user.findUnique({
    where: { email: "organizer@travio.test" },
    select: { id: true, name: true, email: true },
  });
  if (!user) {
    return res.status(401).json({ error: "Seed the database first: npm run seed" });
  }
  req.user = user;
  next();
}

module.exports = requireAuth;
