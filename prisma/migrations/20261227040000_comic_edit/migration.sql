-- AlterTable
ALTER TABLE "ComicDetail" ADD COLUMN     "characters" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "imprint" TEXT,
ADD COLUMN     "storyTitle" TEXT;

-- AlterTable
ALTER TABLE "Copy" ADD COLUMN     "variantLetter" TEXT;

-- AlterTable
ALTER TABLE "UserMediaProgress" ADD COLUMN     "charactersOverride" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "coverDateOverride" TIMESTAMP(3),
ADD COLUMN     "creatorsOverride" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "imprintOverride" TEXT,
ADD COLUMN     "issueNumberOverride" TEXT,
ADD COLUMN     "seriesGroup" TEXT,
ADD COLUMN     "storyTitleOverride" TEXT;

