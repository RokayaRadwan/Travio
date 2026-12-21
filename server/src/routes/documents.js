// Jana — UC-21 Manage trip documents: list, upload and open tickets, booking
// confirmations and photos. Members only (section 2.4). The files are stored in the
// shared database, so a list must never select `data`.
const express = require("express");
const multer = require("multer");
const prisma = require("../db");
const requireAuth = require("../middleware/requireAuth");
const { requireTripMember } = require("../middleware/requireTripMember");
const { parseId } = require("../lib/validate");
const { MAX_BYTES, FILE_ERROR, detectType, cleanName } = require("../lib/documents");
const { tellTrip } = require("../live");

const router = express.Router({ mergeParams: true });
router.use(requireAuth, requireTripMember); // before the upload, so only members can send files

const LISTED = {
  id: true, name: true, mimeType: true, size: true, createdAt: true,
  uploadedBy: { select: { user: { select: { name: true } } } },
};
const publicDocument = ({ uploadedBy, ...d }) => ({ ...d, uploadedBy: uploadedBy.user.name });

const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  defParamCharset: "utf8", // Arabic file names
}).single("file");

// One file in the form field "file". Too big, or not one file: 400 with the reason.
function receiveFile(req, res, next) {
  receive(req, res, (err) => {
    if (err instanceof multer.MulterError) return res.status(400).json({ error: FILE_ERROR });
    if (err) return res.status(400).json({ error: "The upload didn't finish. Please try again." });
    next();
  });
}

router.get("/", async (req, res) => {
  const documents = await prisma.document.findMany({
    where: { tripId: req.tripId },
    select: LISTED,
    orderBy: { createdAt: "desc" },
  });
  res.json({ documents: documents.map(publicDocument) });
});

router.post("/", receiveFile, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose a file to upload" });
  const type = detectType(req.file.buffer);
  if (!type) return res.status(400).json({ error: FILE_ERROR });

  const document = await prisma.document.create({
    data: {
      tripId: req.tripId,
      uploadedById: req.membership.id,
      name: cleanName(req.file.originalname, type),
      mimeType: type.mimeType,
      size: req.file.size,
      data: req.file.buffer,
    },
    select: LISTED,
  });
  tellTrip(req.tripId, "document:added");
  res.status(201).json({ document: publicDocument(document) });
});

// Opens in the browser; ?download=1 saves it instead.
router.get("/:documentId/file", async (req, res) => {
  const id = parseId(req.params.documentId);
  const document = id ? await prisma.document.findFirst({ where: { id, tripId: req.tripId } }) : null;
  if (!document) return res.status(404).json({ error: "This document no longer exists" });

  res.attachment(document.name); // sets a safe Content-Disposition, also for Arabic names
  if (!req.query.download) {
    res.set("Content-Disposition", res.get("Content-Disposition").replace(/^attachment/, "inline"));
  }
  res.set({
    "Content-Type": document.mimeType,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  });
  res.send(Buffer.from(document.data));
});

module.exports = router;
