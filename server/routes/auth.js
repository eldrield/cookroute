import express from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { body, validationResult } from 'express-validator';
import { prisma } from '../lib/prisma.js';
import logger from '../lib/logger.js';
import { setSessionCookie, clearSessionCookie, requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Limite les tentatives de connexion / inscription (anti force brute)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de tentatives. Réessayez dans quelques minutes.' },
});

const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  countryId: u.countryId,
  languageCode: u.languageCode,
  subscriptionPlan: u.subscriptionPlan,
});

function validationErrors(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({ error: 'Données invalides', details: errors.array() });
  return true;
}

// Coût bcrypt : assez lent pour freiner une attaque, assez rapide pour l'utilisateur
const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 12;
// Hash factice : on compare quand même quand l'e-mail n'existe pas, pour un temps de réponse identique
const DUMMY_HASH = bcrypt.hashSync('compte-inexistant', 4);

router.post(
  '/register',
  authLimiter,
  [
    body('email').isEmail().withMessage('Adresse courriel invalide').normalizeEmail({ gmail_remove_dots: false }),
    body('password').isLength({ min: 8, max: 128 }).withMessage('Le mot de passe doit contenir au moins 8 caractères'),
    body('name').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
    body('countryId').optional({ values: 'null' }).isInt({ min: 1 }).toInt(),
    body('languageCode').optional({ values: 'null' }).isString().isLength({ max: 5 }),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;
    try {
      const { email, password, name, countryId, languageCode } = req.body;
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) return res.status(409).json({ error: 'Un compte existe déjà avec cette adresse.' });

      const user = await prisma.user.create({
        data: {
          email,
          name: name || null,
          passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
          countryId: countryId ?? null,
          languageCode: languageCode ?? null,
        },
      });
      setSessionCookie(res, user.id);
      logger.info('Compte créé', { userId: user.id });
      res.status(201).json({ user: publicUser(user) });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/login',
  authLimiter,
  [body('email').isEmail().normalizeEmail({ gmail_remove_dots: false }), body('password').isString().notEmpty()],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;
    try {
      const { email, password } = req.body;
      const user = await prisma.user.findUnique({ where: { email } });
      const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
      // Même message que le compte existe ou non : on ne révèle pas quels e-mails sont inscrits
      if (!user || !user.passwordHash || !valid) {
        return res.status(401).json({ error: 'Courriel ou mot de passe incorrect.' });
      }
      setSessionCookie(res, user.id);
      res.json({ user: publicUser(user) });
    } catch (err) {
      next(err);
    }
  },
);

router.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
