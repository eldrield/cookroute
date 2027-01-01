import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { prisma } from './lib/prisma.js';
import logger from './lib/logger.js';
import { loadUser } from './middleware/auth.js';
import { IS_PROD } from './lib/env.js';

import authRoutes from './routes/auth.js';
import usersRoutes from './routes/users.js';
import recipesRoutes from './routes/recipes.js';
import ingredientsRoutes from './routes/ingredients.js';
import storesRoutes from './routes/stores.js';
import countriesRoutes from './routes/countries.js';
import languagesRoutes from './routes/languages.js';
import planningRoutes from './routes/planning.js';
import shoppingRoutes from './routes/shopping.js';
import pantryRoutes from './routes/pantry.js';
import sharedRoutes from './routes/shared.js';

const app = express();

// Derrière le proxy de Vercel : nécessaire pour l'IP réelle (limitation de débit)
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet());
// Le front et l'API sont servis depuis la même origine (Vercel, ou le proxy Vite en dev) :
// pas besoin d'ouvrir le CORS, ce qui protège aussi le cookie de session.
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: IS_PROD ? 300 : 10000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Trop de requêtes, réessayez plus tard.' },
  }),
);

app.use(loadUser);

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/recipes', recipesRoutes);
app.use('/api/ingredients', ingredientsRoutes);
app.use('/api/stores', storesRoutes);
app.use('/api/countries', countriesRoutes);
app.use('/api/languages', languagesRoutes);
app.use('/api/planning', planningRoutes);
app.use('/api/shopping', shoppingRoutes);
app.use('/api/pantry', pantryRoutes);
app.use('/api/shared', sharedRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Route non trouvée', path: req.originalUrl });
});

// Gestion centralisée des erreurs : jamais de détails internes en production
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  logger.error('Erreur serveur', { message: err.message, path: req.path, method: req.method });
  res.status(err.status || 500).json({
    error: IS_PROD ? 'Erreur interne du serveur' : err.message,
  });
});

export default app;
