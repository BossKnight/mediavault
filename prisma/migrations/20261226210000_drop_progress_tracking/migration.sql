-- DropIndex
DROP INDEX "UserMediaProgress_userId_status_idx";

-- AlterTable
ALTER TABLE "UserMediaProgress" DROP COLUMN "completedAt",
DROP COLUMN "hoursPlayed",
DROP COLUMN "startedAt",
DROP COLUMN "status";

-- DropEnum
DROP TYPE "WatchStatus";

