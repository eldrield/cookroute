import { validationResult } from 'express-validator';
import logger from './logger.js';

/** Renvoie 400 avec le détail des erreurs si la validation express-validator a échoué. */
export function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    logger.warn('Erreurs de validation', { path: req.path, count: errors.array().length });
    return res.status(400).json({ error: 'Données invalides', details: errors.array() });
  }
  next();
}
