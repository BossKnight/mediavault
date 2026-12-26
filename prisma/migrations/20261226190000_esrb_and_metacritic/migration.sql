-- AlterTable
ALTER TABLE "MediaItem" ADD COLUMN "esrbRating" TEXT;
ALTER TABLE "MediaItem" ADD COLUMN "metacriticScore" INTEGER;

-- Ratings used to be saved with their board, as "ESRB T". Only the ESRB's are offered now.
UPDATE "UserMediaProgress" SET "ageRatingOverride" = substring("ageRatingOverride" FROM 6) WHERE "ageRatingOverride" LIKE 'ESRB %';
