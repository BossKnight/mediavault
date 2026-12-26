-- CreateEnum
CREATE TYPE "BookKind" AS ENUM ('FICTION', 'NONFICTION');

-- AlterTable
ALTER TABLE "UserMediaProgress" ADD COLUMN     "bookKindOverride" "BookKind";

