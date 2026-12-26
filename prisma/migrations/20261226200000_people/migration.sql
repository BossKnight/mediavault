-- AlterTable
ALTER TABLE "Credit" ADD COLUMN     "personId" TEXT;

-- CreateTable
CREATE TABLE "Person" (
    "imdbId" TEXT NOT NULL,
    "photoPath" TEXT,
    "checkedAt" TIMESTAMP(3),

    CONSTRAINT "Person_pkey" PRIMARY KEY ("imdbId")
);

-- CreateIndex
CREATE INDEX "Credit_personId_idx" ON "Credit"("personId");

-- AddForeignKey
ALTER TABLE "Credit" ADD CONSTRAINT "Credit_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("imdbId") ON DELETE SET NULL ON UPDATE CASCADE;

