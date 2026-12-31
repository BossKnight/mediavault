import { PrismaClient } from "@prisma/client";
import { withVerifiedServer } from "@/lib/database-url";

// Prevents exhausting the database connection pool from hot-reload creating
// a new PrismaClient on every file change in development.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createClient(): PrismaClient {
  const address = process.env.DATABASE_URL;
  // Without an address, Prisma's own error names the missing setting.
  return address ? new PrismaClient({ datasourceUrl: withVerifiedServer(address) }) : new PrismaClient();
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
