-- These columns shipped in the schema before migrations were committed, so a
-- database synced locally may already have them. IF NOT EXISTS covers both.
ALTER TABLE "UserMediaProgress" ADD COLUMN IF NOT EXISTS "titleOverride" TEXT;
ALTER TABLE "UserMediaProgress" ADD COLUMN IF NOT EXISTS "coverUrlOverride" TEXT;
