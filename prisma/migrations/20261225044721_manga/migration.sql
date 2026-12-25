-- AlterEnum
ALTER TYPE "MediaType" ADD VALUE 'MANGA';

-- AlterTable
ALTER TABLE "Copy" ADD COLUMN     "volumes" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
