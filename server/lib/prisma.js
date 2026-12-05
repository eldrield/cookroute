import { PrismaClient } from '@prisma/client';

// Un seul client Prisma par processus (évite d'épuiser les connexions,
// notamment en serverless où le module peut être rechargé à chaud en dev).
const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__cookroutePrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__cookroutePrisma = prisma;
}
