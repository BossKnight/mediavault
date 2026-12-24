-- CreateEnum
CREATE TYPE "KeyCategory" AS ENUM ('FIRST_APPEARANCE', 'CAMEO', 'DEATH', 'ORIGIN', 'ICONIC_COVER', 'OTHER');

-- AlterEnum
ALTER TYPE "MediaType" ADD VALUE 'COMIC';

-- AlterEnum
ALTER TYPE "MetadataSource" ADD VALUE 'VERSEDB';

-- CreateTable
CREATE TABLE "ComicDetail" (
    "mediaItemId" TEXT NOT NULL,
    "seriesName" TEXT NOT NULL,
    "seriesStartYear" INTEGER,
    "issueNumber" TEXT,
    "issueOrder" DOUBLE PRECISION,
    "publisher" TEXT,

    CONSTRAINT "ComicDetail_pkey" PRIMARY KEY ("mediaItemId")
);

-- CreateTable
CREATE TABLE "KeyReason" (
    "id" TEXT NOT NULL,
    "mediaItemId" TEXT NOT NULL,
    "category" "KeyCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "KeyReason_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "KeyReason_mediaItemId_position_key" ON "KeyReason"("mediaItemId", "position");

-- AddForeignKey
ALTER TABLE "ComicDetail" ADD CONSTRAINT "ComicDetail_mediaItemId_fkey" FOREIGN KEY ("mediaItemId") REFERENCES "MediaItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KeyReason" ADD CONSTRAINT "KeyReason_mediaItemId_fkey" FOREIGN KEY ("mediaItemId") REFERENCES "MediaItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
