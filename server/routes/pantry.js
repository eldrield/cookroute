import express from 'express';
import { body, param } from 'express-validator';
import { prisma } from '../lib/prisma.js';
import { handleValidationErrors } from '../lib/validation.js';
import { requireAuth } from '../middleware/auth.js';

// Garde-manger : ce que l'utilisateur a déjà chez lui. Chacun ne voit et ne modifie que le sien.
const router = express.Router();
router.use(requireAuth);

const include = { ingredient: { select: { id: true, name: true, category: true } } };
const ingredientParam = param('ingredientId').isInt({ min: 1 }).withMessage('ID invalide').toInt();

// GET /api/pantry — mon garde-manger
router.get('/', async (req, res, next) => {
  try {
    const items = await prisma.pantryItem.findMany({
      where: { userId: req.user.id },
      include,
      orderBy: { ingredient: { name: 'asc' } },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

// PUT /api/pantry/:ingredientId — ajoute ou met à jour un ingrédient
// Sans quantité : « j'en ai toujours », l'ingrédient disparaît des listes de courses.
router.put(
  '/:ingredientId',
  [
    ingredientParam,
    body('quantity').optional({ values: 'null' }).isFloat({ gt: 0, max: 100000 }).withMessage('Quantité invalide').toFloat(),
    body('unit').optional({ values: 'null' }).trim().isLength({ min: 1, max: 50 }).withMessage('Unité invalide'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { ingredientId } = req.params;
      const quantity = req.body.quantity ?? null;
      if (quantity !== null && !req.body.unit) return res.status(400).json({ error: 'Indiquez l’unité de la quantité' });
      const unit = quantity === null ? null : req.body.unit;

      const ingredient = await prisma.ingredient.findUnique({ where: { id: ingredientId }, select: { id: true } });
      if (!ingredient) return res.status(404).json({ error: 'Ingrédient non trouvé' });

      const item = await prisma.pantryItem.upsert({
        where: { userId_ingredientId: { userId: req.user.id, ingredientId } },
        update: { quantity, unit },
        create: { userId: req.user.id, ingredientId, quantity, unit },
        include,
      });
      res.json({ item });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/pantry/:ingredientId — retire un ingrédient du garde-manger
router.delete('/:ingredientId', [ingredientParam], handleValidationErrors, async (req, res, next) => {
  try {
    const { count } = await prisma.pantryItem.deleteMany({
      where: { userId: req.user.id, ingredientId: req.params.ingredientId },
    });
    if (count === 0) return res.status(404).json({ error: 'Pas dans le garde-manger' });
    res.json({ message: 'Retiré du garde-manger' });
  } catch (err) {
    next(err);
  }
});

export default router;
