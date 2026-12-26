-- AlterTable
ALTER TABLE "MediaItem" ADD COLUMN     "backdropUrl" TEXT,
ADD COLUMN     "certification" TEXT,
ADD COLUMN     "countries" TEXT[],
ADD COLUMN     "language" TEXT,
ADD COLUMN     "originalTitle" TEXT,
ADD COLUMN     "runtimeMinutes" INTEGER,
ADD COLUMN     "showStatus" TEXT,
ADD COLUMN     "studios" TEXT[],
ADD COLUMN     "tagline" TEXT,
ADD COLUMN     "tvdbId" TEXT,
ADD COLUMN     "wikidataId" TEXT;

