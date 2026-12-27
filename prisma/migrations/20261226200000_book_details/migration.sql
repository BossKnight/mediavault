-- AlterTable
ALTER TABLE "Copy" ADD COLUMN     "country" TEXT,
ADD COLUMN     "language" TEXT,
ADD COLUMN     "translators" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "MediaItem" ADD COLUMN     "authors" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "subtitle" TEXT;

-- AlterTable
ALTER TABLE "UserMediaProgress" ADD COLUMN     "authorsOverride" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "illustrators" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "subjectsOverride" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "subtitleOverride" TEXT;
