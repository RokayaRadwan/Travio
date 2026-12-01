-- System administrator role (UC-29 to UC-31) and account suspension (UC-29).
ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'user',
ADD COLUMN "suspendedAt" TIMESTAMP(3);
