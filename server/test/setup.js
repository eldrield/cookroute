// Les tests tournent sur une vraie base PostgreSQL dédiée (.env.test), pas sur des simulations :
// on vérifie ainsi les vraies requêtes Prisma, contraintes et relations comprises.
import { config } from 'dotenv';

config({ path: '.env.test', override: true });

if (!process.env.DATABASE_URL?.includes('test')) {
  throw new Error('Par sécurité, DATABASE_URL doit pointer vers une base de test (son nom doit contenir « test »).');
}
