-- AlterTable
ALTER TABLE "MediaItem" ADD COLUMN     "seriesName" TEXT;

-- AlterTable
ALTER TABLE "UserMediaProgress" ADD COLUMN     "seriesOverride" TEXT,
ADD COLUMN     "seriesPosition" INTEGER;
