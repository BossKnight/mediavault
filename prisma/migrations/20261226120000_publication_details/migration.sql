-- AlterTable
ALTER TABLE "ComicDetail" ADD COLUMN     "coverDate" TIMESTAMP(3),
ADD COLUMN     "firstVolumeDate" TIMESTAMP(3),
ADD COLUMN     "language" TEXT,
ADD COLUMN     "latestVolumeDate" TIMESTAMP(3),
ADD COLUMN     "minAge" INTEGER,
ADD COLUMN     "pageCount" INTEGER,
ADD COLUMN     "publisherLogoUrl" TEXT,
ADD COLUMN     "seriesStatus" TEXT;
