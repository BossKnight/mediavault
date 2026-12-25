-- CreateTable
CREATE TABLE "ScannedBarcode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "mediaType" "MediaType" NOT NULL,
    "format" TEXT,
    "productName" TEXT,
    "results" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScannedBarcode_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ScannedBarcode_userId_mediaType_code_key" ON "ScannedBarcode"("userId", "mediaType", "code");

-- AddForeignKey
ALTER TABLE "ScannedBarcode" ADD CONSTRAINT "ScannedBarcode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

