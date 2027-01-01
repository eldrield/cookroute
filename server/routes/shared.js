import express from 'express';
import rateLimit from 'express-rate-limit';
import { body, param } from 'express-validator';
import { prisma } from '../lib/prisma.js';
import { handleValidationErrors } from '../lib/validation.js';
import { IS_PROD } from '../lib/env.js';

// Liste de courses partagée par lien : sans compte, on peut seulement la lire et cocher des articles.
// Rien sur le propriétaire n'est renvoyé. Le jeton est révocable par le propriétaire.
const router = express.Router();

router.use(
  rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: IS_PROD ? 150 : 10000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Trop de requêtes, réessayez plus tard.' },
  }),
);
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Jeton : 24 octets en base64url = 32 caractères
const tokenParam = param('token').matches(/^[A-Za-z0-9_-]{32}$/).withMessage('Lien invalide');

const sharedList = (token) =>
  prisma.shoppingList.findUnique({
    where: { shareToken: token },
    select: {
      id: true,
      name: true,
      createdAt: true,
      items: {
        orderBy: { id: 'asc' },
        select: {
          id: true,
          quantity: true,
          unit: true,
          isPurchased: true,
          estimatedPrice: true,
          ingredient: { select: { name: true, category: true } },
        },
      },
    },
  });

// GET /api/shared/:token
router.get('/:token', [tokenParam], handleValidationErrors, async (req, res, next) => {
  try {
    const list = await sharedList(req.params.token);
    if (!list) return res.status(404).json({ error: 'Ce lien ne fonctionne plus' });
    const { id, ...rest } = list;
    res.json({ list: rest });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/shared/:token/items/:itemId — cocher / décocher un article
router.patch(
  '/:token/items/:itemId',
  [tokenParam, param('itemId').isInt({ min: 1 }).toInt(), body('isPurchased').isBoolean().toBoolean()],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const list = await prisma.shoppingList.findUnique({ where: { shareToken: req.params.token }, select: { id: true } });
      if (!list) return res.status(404).json({ error: 'Ce lien ne fonctionne plus' });
      const { count } = await prisma.shoppingListItem.updateMany({
        where: { id: req.params.itemId, shoppingListId: list.id },
        data: { isPurchased: req.body.isPurchased },
      });
      if (count === 0) return res.status(404).json({ error: 'Article non trouvé' });
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
