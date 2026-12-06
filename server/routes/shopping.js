import express from 'express';
import { body, param } from 'express-validator';
import { prisma } from '../lib/prisma.js';
import { handleValidationErrors } from '../lib/validation.js';
import { requireAuth } from '../middleware/auth.js';
import { getWeekDates } from './planning.js';

// Listes de courses : chaque utilisateur ne voit et ne modifie que les siennes.
const router = express.Router();
router.use(requireAuth);

const withItems = { items: { include: { ingredient: true }, orderBy: { id: 'asc' } } };
const idParam = (name) => param(name).isInt({ min: 1 }).withMessage('ID invalide').toInt();

/** Coût estimé d'une quantité, au prorata du paquet quand les unités concordent. */
export function estimateCost({ quantity, unit, packagePrice, packageQuantity, packageUnit }) {
  if (!packagePrice) return null;
  if (packageQuantity && packageUnit === unit) {
    return Math.round((quantity / packageQuantity) * packagePrice * 100) / 100;
  }
  return packagePrice;
}

/** Regroupe les ingrédients de plusieurs recettes (même ingrédient + même unité = une ligne). */
export function aggregateIngredients(recipes) {
  const lines = new Map();
  for (const recipe of recipes) {
    for (const ri of recipe.ingredients) {
      const key = `${ri.ingredientId}_${ri.unit}`;
      const line = lines.get(key) ?? { ingredientId: ri.ingredientId, unit: ri.unit, quantity: 0, estimatedPrice: 0, priced: false };
      line.quantity += ri.quantity;
      const cost = estimateCost(ri);
      if (cost !== null) {
        line.estimatedPrice += cost;
        line.priced = true;
      }
      lines.set(key, line);
    }
  }
  return [...lines.values()].map(({ priced, estimatedPrice, ...l }) => ({
    ...l,
    estimatedPrice: priced ? Math.round(estimatedPrice * 100) / 100 : null,
  }));
}

/** Charge une liste appartenant à l'utilisateur connecté (404 sinon). */
async function ownList(req, res, id) {
  const list = await prisma.shoppingList.findFirst({ where: { id, userId: req.user.id }, include: withItems });
  if (!list) res.status(404).json({ error: 'Liste non trouvée' });
  return list;
}

// GET /api/shopping — mes listes
router.get('/', async (req, res, next) => {
  try {
    const lists = await prisma.shoppingList.findMany({
      where: { userId: req.user.id },
      include: withItems,
      orderBy: { createdAt: 'desc' },
    });
    res.json({ lists });
  } catch (err) {
    next(err);
  }
});

// GET /api/shopping/:id
router.get('/:id', [idParam('id')], handleValidationErrors, async (req, res, next) => {
  try {
    const list = await ownList(req, res, req.params.id);
    if (list) res.json({ list });
  } catch (err) {
    next(err);
  }
});

// POST /api/shopping/from-planning — génère la liste de la semaine à partir de mon planning
router.post(
  '/from-planning',
  [body('week').isISO8601().withMessage('Date de semaine invalide'), body('name').optional().trim().isLength({ min: 1, max: 255 })],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const dates = getWeekDates(req.body.week);
      const meals = await prisma.mealPlanning.findMany({
        where: {
          userId: req.user.id,
          recipeId: { not: null },
          date: { gte: new Date(`${dates[0]}T00:00:00Z`), lte: new Date(`${dates[6]}T00:00:00Z`) },
        },
        include: { recipe: { include: { ingredients: true } } },
      });
      if (meals.length === 0) return res.status(400).json({ error: 'Aucun repas planifié cette semaine.' });

      const lines = aggregateIngredients(meals.map((m) => m.recipe));
      const name = req.body.name ?? `Courses de la semaine du ${dates[0]}`;
      // Régénérer remplace la liste de la même semaine au lieu d'en créer une en double
      const [, list] = await prisma.$transaction([
        prisma.shoppingList.deleteMany({ where: { userId: req.user.id, name } }),
        prisma.shoppingList.create({
          data: { name, userId: req.user.id, items: { create: lines } },
          include: withItems,
        }),
      ]);
      res.status(201).json({ list });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/shopping/:listId/items/:itemId — cocher / décocher un article
router.patch(
  '/:listId/items/:itemId',
  [idParam('listId'), idParam('itemId'), body('isPurchased').isBoolean().toBoolean()],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const list = await ownList(req, res, req.params.listId);
      if (!list) return;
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

// DELETE /api/shopping/:id
router.delete('/:id', [idParam('id')], handleValidationErrors, async (req, res, next) => {
  try {
    const { count } = await prisma.shoppingList.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
    if (count === 0) return res.status(404).json({ error: 'Liste non trouvée' });
    res.json({ message: 'Liste supprimée' });
  } catch (err) {
    next(err);
  }
});

export default router;
