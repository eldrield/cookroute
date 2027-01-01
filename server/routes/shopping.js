import crypto from 'node:crypto';
import express from 'express';
import { body, param } from 'express-validator';
import { prisma } from '../lib/prisma.js';
import { handleValidationErrors } from '../lib/validation.js';
import { requireAuth } from '../middleware/auth.js';
import { getWeekDates } from './planning.js';
import { convertQuantity, effectiveIngredient, ingredientCost, scaleRecipe } from '../../shared/recipeMath.js';

// Listes de courses : chaque utilisateur ne voit et ne modifie que les siennes.
const router = express.Router();
router.use(requireAuth);

const withItems = { items: { include: { ingredient: true }, orderBy: { id: 'asc' } } };
const idParam = (name) => param(name).isInt({ min: 1 }).withMessage('ID invalide').toInt();

/**
 * Coût estimé d'une quantité, au prorata du paquet (avec conversion d'unités).
 * Si les unités ne se convertissent pas (ex. pièces vs grammes), on compte un paquet entier :
 * c'est ce qu'il faudra acheter au minimum.
 */
export function estimateCost(ri) {
  const e = effectiveIngredient(ri);
  if (!e.packagePrice) return null;
  const cost = ingredientCost(ri);
  return Math.round((cost ?? e.packagePrice) * 100) / 100;
}

/**
 * Regroupe les ingrédients de plusieurs recettes : un même ingrédient forme une seule ligne
 * quand ses unités se convertissent (ex. 500 g + 1 kg = 1500 g), sinon une ligne par unité.
 */
export function aggregateIngredients(recipes) {
  const lines = [];
  for (const recipe of recipes) {
    for (const ri of recipe.ingredients) {
      let line = lines.find(
        (l) => l.ingredientId === ri.ingredientId && convertQuantity(ri.quantity, ri.unit, l.unit) !== null,
      );
      if (!line) {
        line = { ingredientId: ri.ingredientId, unit: ri.unit, quantity: 0, estimatedPrice: 0, priced: false };
        lines.push(line);
      }
      line.quantity += convertQuantity(ri.quantity, ri.unit, line.unit);
      const cost = estimateCost(ri);
      if (cost !== null) {
        line.estimatedPrice += cost;
        line.priced = true;
      }
    }
  }
  return lines.map(({ priced, estimatedPrice, quantity, ...l }) => ({
    ...l,
    quantity: Math.round(quantity * 100) / 100,
    estimatedPrice: priced ? Math.round(estimatedPrice * 100) / 100 : null,
  }));
}

/**
 * Retire du besoin ce que l'utilisateur a déjà dans son garde-manger.
 * - Sans quantité : l'ingrédient est toujours disponible, la ligne disparaît.
 * - Avec quantité : elle est déduite (unités converties), le coût estimé baisse au prorata.
 *   Si les unités ne se convertissent pas (ex. pièces contre grammes), la ligne reste telle quelle.
 * Renvoie { lines, covered } : covered liste ce qui a été pris dans le garde-manger.
 */
export function applyPantry(lines, pantryItems) {
  const stock = new Map(pantryItems.map((p) => [p.ingredientId, { ...p }]));
  const covered = [];
  const kept = [];
  for (const line of lines) {
    const p = stock.get(line.ingredientId);
    if (!p) {
      kept.push(line);
      continue;
    }
    if (p.quantity == null) {
      covered.push({ ingredientId: line.ingredientId, quantity: line.quantity, unit: line.unit, always: true });
      continue;
    }
    const have = convertQuantity(p.quantity, p.unit, line.unit);
    if (have === null || have <= 0) {
      kept.push(line);
      continue;
    }
    const used = Math.min(have, line.quantity);
    // Ce qui reste du garde-manger peut servir à une autre ligne du même ingrédient
    p.quantity -= convertQuantity(used, line.unit, p.unit);
    covered.push({ ingredientId: line.ingredientId, quantity: Math.round(used * 100) / 100, unit: line.unit, always: false });
    const remaining = Math.round((line.quantity - used) * 100) / 100;
    if (remaining <= 0) continue;
    const ratio = remaining / line.quantity;
    kept.push({
      ...line,
      quantity: remaining,
      estimatedPrice: line.estimatedPrice == null ? null : Math.round(line.estimatedPrice * ratio * 100) / 100,
    });
  }
  return { lines: kept, covered };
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
        include: { recipe: { include: { ingredients: { include: { ingredient: true } } } } },
      });
      if (meals.length === 0) return res.status(400).json({ error: 'Aucun repas planifié cette semaine.' });

      const needed = aggregateIngredients(meals.map((m) => scaleRecipe(m.recipe, m.servings)));
      const pantryItems = await prisma.pantryItem.findMany({ where: { userId: req.user.id } });
      const { lines, covered } = applyPantry(needed, pantryItems);
      const name = req.body.name ?? `Courses de la semaine du ${dates[0]}`;
      // Régénérer remplace la liste de la même semaine au lieu d'en créer une en double.
      // On garde son lien de partage et les articles déjà cochés (même ingrédient, même unité).
      const previous = await prisma.shoppingList.findFirst({
        where: { userId: req.user.id, name },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      });
      const wasPurchased = (l) =>
        previous?.items.some((i) => i.isPurchased && i.ingredientId === l.ingredientId && i.unit === l.unit) ?? false;
      const [, list] = await prisma.$transaction([
        prisma.shoppingList.deleteMany({ where: { userId: req.user.id, name } }),
        prisma.shoppingList.create({
          data: {
            name,
            userId: req.user.id,
            shareToken: previous?.shareToken ?? null,
            items: { create: lines.map((l) => ({ ...l, isPurchased: wasPurchased(l) })) },
          },
          include: withItems,
        }),
      ]);
      // Ce qui a été pris dans le garde-manger, avec le nom de l'ingrédient, pour l'afficher
      const names = new Map(meals.flatMap((m) => m.recipe.ingredients.map((ri) => [ri.ingredientId, ri.ingredient.name])));
      res.status(201).json({ list, fromPantry: covered.map((c) => ({ ...c, name: names.get(c.ingredientId) })) });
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

// POST /api/shopping/:id/share — crée (ou renvoie) le lien de partage de la liste
router.post('/:id/share', [idParam('id')], handleValidationErrors, async (req, res, next) => {
  try {
    const list = await ownList(req, res, req.params.id);
    if (!list) return;
    if (list.shareToken) return res.json({ token: list.shareToken });
    // 24 octets aléatoires : impossible à deviner, à révoquer si le lien circule trop
    const token = crypto.randomBytes(24).toString('base64url');
    await prisma.shoppingList.update({ where: { id: list.id }, data: { shareToken: token } });
    res.status(201).json({ token });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/shopping/:id/share — arrête le partage : l'ancien lien ne marche plus
router.delete('/:id/share', [idParam('id')], handleValidationErrors, async (req, res, next) => {
  try {
    const list = await ownList(req, res, req.params.id);
    if (!list) return;
    await prisma.shoppingList.update({ where: { id: list.id }, data: { shareToken: null } });
    res.json({ message: 'Partage arrêté' });
  } catch (err) {
    next(err);
  }
});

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
