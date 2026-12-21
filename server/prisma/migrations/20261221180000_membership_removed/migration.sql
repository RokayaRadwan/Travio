-- FR-59: a removed member's record is kept (marked with the date), so the trip's
-- expenses, shares and repayments still add up. NULL = still in the trip.
ALTER TABLE "Membership" ADD COLUMN "removedAt" TIMESTAMP(3);
