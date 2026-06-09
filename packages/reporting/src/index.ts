import { PrismaClient } from "./generated/client/index.js";

const globalForPrisma = globalThis as unknown as {
  dashboardPrisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.dashboardPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.dashboardPrisma = prisma;
}

export * from "./generated/client/index.js";