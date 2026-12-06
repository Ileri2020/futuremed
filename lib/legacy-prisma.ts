import { PrismaClient } from "@prisma/client";

const globalForLegacyPrisma = globalThis as typeof globalThis & {
  legacyPrisma?: PrismaClient;
};

export function getLegacyPrisma() {
  const url = process.env.MONGODB_URL2;
  if (!url) {
    throw new Error("The legacy database connection is not configured.");
  }

  if (!globalForLegacyPrisma.legacyPrisma) {
    globalForLegacyPrisma.legacyPrisma = new PrismaClient({
      datasources: { db: { url } },
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
  }

  return globalForLegacyPrisma.legacyPrisma;
}
