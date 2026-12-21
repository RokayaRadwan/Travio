-- FR-56 personal budget: a private limit per member, in piastres.
ALTER TABLE "Membership" ADD COLUMN "personalBudget" INTEGER;

-- FR-44 receipts: one file per expense. Only adds things, so teammates who haven't
-- pulled yet keep working.

CREATE TABLE "Receipt" (
    "id" SERIAL NOT NULL,
    "expenseId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Receipt_expenseId_key" ON "Receipt"("expenseId");

ALTER TABLE "Receipt" ADD CONSTRAINT "Receipt_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same rule as every other table: block Supabase's automatic REST API (see README)
ALTER TABLE "Receipt" ENABLE ROW LEVEL SECURITY;
