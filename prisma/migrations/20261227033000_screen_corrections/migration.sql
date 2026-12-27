-- AlterTable
ALTER TABLE "UserMediaProgress" ADD COLUMN     "countriesOverride" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "englishTitle" TEXT,
ADD COLUMN     "languageOverride" TEXT,
ADD COLUMN     "originalTitleOverride" TEXT,
ADD COLUMN     "outline" TEXT,
ADD COLUMN     "runtimeOverride" INTEGER,
ADD COLUMN     "showStatusOverride" TEXT,
ADD COLUMN     "studiosOverride" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "taglineOverride" TEXT;

