// Serveur de développement local. Sur Vercel, c'est api/index.js qui sert l'API.
import 'dotenv/config';
import app from './app.js';
import logger from './lib/logger.js';

const PORT = Number(process.env.PORT) || 3901;

app.listen(PORT, () => {
  logger.info(`API CookRoute sur http://localhost:${PORT}`);
});
