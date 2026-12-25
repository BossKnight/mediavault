-- CreateTable
CREATE TABLE "EntryImage" (
    "id" TEXT NOT NULL,
    "progressId" TEXT NOT NULL,
    "pathname" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EntryImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EntryImage_pathname_key" ON "EntryImage"("pathname");

-- CreateIndex
CREATE INDEX "EntryImage_progressId_idx" ON "EntryImage"("progressId");

-- AddForeignKey
ALTER TABLE "EntryImage" ADD CONSTRAINT "EntryImage_progressId_fkey" FOREIGN KEY ("progressId") REFERENCES "UserMediaProgress"("id") ON DELETE CASCADE ON UPDATE CASCADE;
