import { afterAll, beforeEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { requireTestDatabaseUrl } from "@/lib/test-database-url";

beforeEach(async () => {
  requireTestDatabaseUrl(process.env.DATABASE_URL);
  await prisma.$executeRaw`
    DO $$
    BEGIN
      EXECUTE (
        SELECT 'TRUNCATE TABLE ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' CASCADE'
        FROM pg_tables
        WHERE schemaname = current_schema() AND tablename <> '_prisma_migrations'
      );
    END $$`;
});

afterAll(async () => {
  await prisma.$disconnect();
});
