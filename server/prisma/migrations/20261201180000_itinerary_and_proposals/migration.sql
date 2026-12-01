-- Jana's itinerary and proposal models (from jana/itinerary) replace the draft
-- Activity / Proposal tables. Votes keep their link to a trip Membership.
-- The draft tables were empty when this was written. RLS stays enabled (ALTER, not CREATE).
-- DropForeignKey
ALTER TABLE "Activity" DROP CONSTRAINT "Activity_createdById_fkey";

-- DropForeignKey
ALTER TABLE "Proposal" DROP CONSTRAINT "Proposal_createdById_fkey";

-- DropIndex
DROP INDEX "Activity_tripId_startTime_idx";

-- AlterTable
ALTER TABLE "Activity" DROP COLUMN "createdById",
DROP COLUMN "durationMinutes",
DROP COLUMN "estimatedCost",
DROP COLUMN "latitude",
DROP COLUMN "location",
DROP COLUMN "longitude",
DROP COLUMN "title",
ADD COLUMN     "day" TEXT NOT NULL,
ADD COLUMN     "durationMin" INTEGER NOT NULL,
ADD COLUMN     "links" TEXT,
ADD COLUMN     "name" TEXT NOT NULL,
ADD COLUMN     "place" TEXT,
ADD COLUMN     "proposedBy" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "startTime" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "Proposal" DROP COLUMN "createdById",
DROP COLUMN "description",
DROP COLUMN "title",
ADD COLUMN     "activityId" INTEGER,
ADD COLUMN     "day" TEXT NOT NULL,
ADD COLUMN     "deadline" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "decidedAt" TIMESTAMP(3),
ADD COLUMN     "durationMin" INTEGER NOT NULL,
ADD COLUMN     "links" TEXT,
ADD COLUMN     "name" TEXT NOT NULL,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "place" TEXT,
ADD COLUMN     "proposedBy" TEXT NOT NULL,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "startTime" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Vote" ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- CreateIndex
CREATE INDEX "Activity_tripId_day_idx" ON "Activity"("tripId", "day");

-- CreateIndex
CREATE INDEX "Proposal_tripId_idx" ON "Proposal"("tripId");

