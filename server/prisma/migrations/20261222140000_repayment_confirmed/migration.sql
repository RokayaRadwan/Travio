-- FR-50, FR-51: the payer records a repayment and the receiver (or the organizer) confirms it.
-- Only confirmed repayments count in the balances.
ALTER TABLE "Repayment" ADD COLUMN "confirmedAt" TIMESTAMP(3);

-- Repayments recorded before this change stay as they were: confirmed.
UPDATE "Repayment" SET "confirmedAt" = "paidAt" WHERE "confirmedAt" IS NULL;
