-- CreateTable
CREATE TABLE "Season" (
    "tmdbId" INTEGER NOT NULL,
    "mediaItemId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "overview" TEXT,
    "airDate" TIMESTAMP(3),
    "posterPath" TEXT,
    "checkedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Season_pkey" PRIMARY KEY ("tmdbId")
);

-- CreateTable
CREATE TABLE "Episode" (
    "tmdbId" INTEGER NOT NULL,
    "seasonId" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "overview" TEXT,
    "airDate" TIMESTAMP(3),
    "runtimeMinutes" INTEGER,

    CONSTRAINT "Episode_pkey" PRIMARY KEY ("tmdbId")
);

-- CreateIndex
CREATE INDEX "Season_mediaItemId_idx" ON "Season"("mediaItemId");

-- CreateIndex
CREATE INDEX "Episode_seasonId_idx" ON "Episode"("seasonId");

-- AddForeignKey
ALTER TABLE "Season" ADD CONSTRAINT "Season_mediaItemId_fkey" FOREIGN KEY ("mediaItemId") REFERENCES "MediaItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Episode" ADD CONSTRAINT "Episode_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("tmdbId") ON DELETE CASCADE ON UPDATE CASCADE;

