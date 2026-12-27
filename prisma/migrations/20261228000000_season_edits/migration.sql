-- CreateTable
CREATE TABLE "SeasonEdit" (
    "progressId" TEXT NOT NULL,
    "seasonId" INTEGER NOT NULL,
    "rating" INTEGER,
    "numberOverride" INTEGER,
    "nameOverride" TEXT,
    "overviewOverride" TEXT,
    "airDateOverride" TIMESTAMP(3),
    "coverUrlOverride" TEXT,

    CONSTRAINT "SeasonEdit_pkey" PRIMARY KEY ("progressId","seasonId")
);

-- CreateTable
CREATE TABLE "EpisodeEdit" (
    "progressId" TEXT NOT NULL,
    "episodeId" INTEGER NOT NULL,
    "rating" INTEGER,
    "numberOverride" INTEGER,
    "nameOverride" TEXT,
    "overviewOverride" TEXT,
    "airDateOverride" TIMESTAMP(3),
    "runtimeOverride" INTEGER,
    "originalTitle" TEXT,
    "englishTitle" TEXT,

    CONSTRAINT "EpisodeEdit_pkey" PRIMARY KEY ("progressId","episodeId")
);

-- CreateIndex
CREATE INDEX "SeasonEdit_seasonId_idx" ON "SeasonEdit"("seasonId");

-- CreateIndex
CREATE INDEX "EpisodeEdit_episodeId_idx" ON "EpisodeEdit"("episodeId");

-- AddForeignKey
ALTER TABLE "SeasonEdit" ADD CONSTRAINT "SeasonEdit_progressId_fkey" FOREIGN KEY ("progressId") REFERENCES "UserMediaProgress"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeasonEdit" ADD CONSTRAINT "SeasonEdit_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "Season"("tmdbId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EpisodeEdit" ADD CONSTRAINT "EpisodeEdit_progressId_fkey" FOREIGN KEY ("progressId") REFERENCES "UserMediaProgress"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EpisodeEdit" ADD CONSTRAINT "EpisodeEdit_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode"("tmdbId") ON DELETE CASCADE ON UPDATE CASCADE;

