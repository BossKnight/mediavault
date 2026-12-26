-- CreateTable
CREATE TABLE "GameBox" (
    "id" TEXT NOT NULL,
    "progressId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isChosen" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "GameBox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameBox_progressId_platform_url_key" ON "GameBox"("progressId", "platform", "url");

-- AddForeignKey
ALTER TABLE "GameBox" ADD CONSTRAINT "GameBox_progressId_fkey" FOREIGN KEY ("progressId") REFERENCES "UserMediaProgress"("id") ON DELETE CASCADE ON UPDATE CASCADE;

