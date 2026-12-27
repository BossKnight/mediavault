-- AlterTable
ALTER TABLE "MediaItem" ADD COLUMN "metacriticScores" JSONB;

-- RAWG's ESRB ratings were often wrong. Null has the daily check ask again, for IGDB's
-- first, and fills in the scores with it. A rating the user picked is on UserMediaProgress.
UPDATE "MediaItem" SET "esrbRating" = NULL WHERE "mediaType" = 'GAME' AND "source" = 'RAWG';
