-- CreateEnum
CREATE TYPE "Completeness" AS ENUM ('LOOSE', 'CIB', 'NEW');

-- AlterTable
ALTER TABLE "Copy" ADD COLUMN     "completeness" "Completeness",
ADD COLUMN     "hasBox" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "hasManual" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "region" TEXT;

-- AlterTable
ALTER TABLE "UserMediaProgress" ADD COLUMN     "ageRatingOverride" TEXT,
ADD COLUMN     "developerOverride" TEXT,
ADD COLUMN     "genresOverride" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "overviewOverride" TEXT,
ADD COLUMN     "publisherOverride" TEXT,
ADD COLUMN     "releaseDateOverride" TIMESTAMP(3);

