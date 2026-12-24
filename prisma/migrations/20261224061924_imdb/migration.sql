-- CreateEnum
CREATE TYPE "CreditKind" AS ENUM ('CAST', 'CREW');

-- AlterTable
ALTER TABLE "MediaItem" ADD COLUMN     "imdbId" TEXT,
ADD COLUMN     "imdbRating" DOUBLE PRECISION,
ADD COLUMN     "imdbVotes" INTEGER;

-- CreateTable
CREATE TABLE "Credit" (
    "id" TEXT NOT NULL,
    "mediaItemId" TEXT NOT NULL,
    "kind" "CreditKind" NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT,
    "position" INTEGER NOT NULL,

    CONSTRAINT "Credit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Credit_mediaItemId_position_key" ON "Credit"("mediaItemId", "position");

-- AddForeignKey
ALTER TABLE "Credit" ADD CONSTRAINT "Credit_mediaItemId_fkey" FOREIGN KEY ("mediaItemId") REFERENCES "MediaItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
