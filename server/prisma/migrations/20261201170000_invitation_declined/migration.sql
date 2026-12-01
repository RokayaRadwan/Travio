-- FR-15: an invitee can decline; the link then stops working.
ALTER TABLE "Invitation" ADD COLUMN "declinedAt" TIMESTAMP(3);
