-- Trip documents (UC-21): tickets, booking confirmations and photos, stored in the database
-- CreateTable
CREATE TABLE "Document" (
    "id" SERIAL NOT NULL,
    "tripId" INTEGER NOT NULL,
    "uploadedById" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Document_tripId_idx" ON "Document"("tripId");

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same rule as every other table: block Supabase's automatic REST API (see README)
ALTER TABLE "Document" ENABLE ROW LEVEL SECURITY;
