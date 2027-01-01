import express from 'express';
import { body, param, query } from 'express-validator';
import { prisma } from '../lib/prisma.js';
import { handleValidationErrors } from '../lib/validation.js';
import { requireAuth } from '../middleware/auth.js';

// Planning des repas : chaque utilisateur ne voit et ne modifie que le sien.
const router = express.Router();
router.use(requireAuth);

const MEAL_TYPES = ['MATIN', 'MIDI', 'SOIR'];

/** Les 7 dates (AAAA-MM-JJ, en UTC) de la semaine du lundi au dimanche contenant `date`. */
export function getWeekDates(date) {
  const d = new Date(`${String(date).slice(0, 10)}T00:00:00Z`);
  const day = d.getUTCDay(); // 0 = dimanche
  d.setUTCDate(d.getUTCDate() - (day === 0 ? 6 : day - 1));
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(d);
    x.setUTCDate(d.getUTCDate() + i);
    return x.toISOString().slice(0, 10);
  });
}

const recipeSummary = { select: { id: true, name: true, prepTime: true, cookTime: true, servings: true, difficulty: true } };
const toDate = (s) => new Date(`${s.slice(0, 10)}T00:00:00Z`);
const slotKey = (req) => ({
  date_mealType_userId: { date: toDate(req.params.date), mealType: req.params.mealType, userId: req.user.id },
});

// GET /api/planning?week=AAAA-MM-JJ — la semaine demandée (par défaut la semaine courante)
router.get(
  '/',
  [query('week').optional().isISO8601().withMessage('Date de semaine invalide')],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const dates = getWeekDates(req.query.week ?? new Date().toISOString());
      const meals = await prisma.mealPlanning.findMany({
        where: { userId: req.user.id, date: { gte: toDate(dates[0]), lte: toDate(dates[6]) } },
        include: { recipe: recipeSummary },
      });

      const planning = Object.fromEntries(dates.map((d) => [d, { MATIN: null, MIDI: null, SOIR: null }]));
      for (const meal of meals) {
        const d = meal.date.toISOString().slice(0, 10);
        if (planning[d]) planning[d][meal.mealType] = meal;
      }
      res.json({ planning, weekDates: dates, totalMeals: meals.length });
    } catch (err) {
      next(err);
    }
  },
);

// PUT /api/planning/:date/:mealType — planifie (ou remplace) la recette d'un repas
router.put(
  '/:date/:mealType',
  [
    param('date').isISO8601().withMessage('Date invalide'),
    param('mealType').isIn(MEAL_TYPES).withMessage('Type de repas invalide'),
    body('recipeId').isInt({ min: 1 }).withMessage('ID de recette invalide').toInt(),
    body('servings')
      .optional({ values: 'null' })
      .isInt({ min: 1, max: 50 })
      .withMessage('Le nombre de portions doit être entre 1 et 50')
      .toInt(),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { recipeId } = req.body;
      // Portions : absent = on garde celles déjà choisies, null = celles de la recette
      const servings = 'servings' in req.body ? req.body.servings ?? null : undefined;
      // On ne peut planifier qu'une recette visible : publique ou à soi
      const recipe = await prisma.recipe.findFirst({
        where: { id: recipeId, OR: [{ isPublic: true }, { userId: req.user.id }] },
      });
      if (!recipe) return res.status(404).json({ error: 'Recette non trouvée' });

      const meal = await prisma.mealPlanning.upsert({
        where: slotKey(req),
        update: { recipeId, ...(servings !== undefined && { servings }) },
        create: {
          date: toDate(req.params.date),
          mealType: req.params.mealType,
          userId: req.user.id,
          recipeId,
          servings: servings ?? null,
        },
        include: { recipe: recipeSummary },
      });
      res.json({ message: 'Repas planifié', meal });
    } catch (err) {
      next(err);
    }
  },
);

// POST /api/planning/copy — recopie une semaine dans une autre (recettes et portions)
// Par défaut, les repas déjà prévus dans la semaine d'arrivée sont gardés ; replace: true les remplace.
router.post(
  '/copy',
  [
    body('from').isISO8601().withMessage('Semaine de départ invalide'),
    body('to').isISO8601().withMessage('Semaine d’arrivée invalide'),
    body('replace').optional().isBoolean().toBoolean(),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const from = getWeekDates(req.body.from);
      const to = getWeekDates(req.body.to);
      if (from[0] === to[0]) return res.status(400).json({ error: 'Choisissez une autre semaine que celle affichée' });

      const [source, existing] = await Promise.all([
        prisma.mealPlanning.findMany({
          where: {
            userId: req.user.id,
            date: { gte: toDate(from[0]), lte: toDate(from[6]) },
            // Seulement les recettes encore visibles : publiques ou à soi
            recipe: { OR: [{ isPublic: true }, { userId: req.user.id }] },
          },
        }),
        prisma.mealPlanning.findMany({
          where: { userId: req.user.id, date: { gte: toDate(to[0]), lte: toDate(to[6]) }, recipeId: { not: null } },
          select: { date: true, mealType: true },
        }),
      ]);
      if (source.length === 0) return res.status(400).json({ error: 'Aucun repas planifié cette semaine-là' });

      const taken = new Set(existing.map((m) => `${m.date.toISOString().slice(0, 10)}|${m.mealType}`));
      let copied = 0;
      let skipped = 0;
      await prisma.$transaction(
        source.flatMap((meal) => {
          const date = to[from.indexOf(meal.date.toISOString().slice(0, 10))];
          if (!req.body.replace && taken.has(`${date}|${meal.mealType}`)) {
            skipped += 1;
            return [];
          }
          copied += 1;
          return [
            prisma.mealPlanning.upsert({
              where: { date_mealType_userId: { date: toDate(date), mealType: meal.mealType, userId: req.user.id } },
              update: { recipeId: meal.recipeId, servings: meal.servings },
              create: { date: toDate(date), mealType: meal.mealType, userId: req.user.id, recipeId: meal.recipeId, servings: meal.servings },
            }),
          ];
        }),
      );
      res.json({ copied, skipped });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/planning/:date/:mealType — retire le repas planifié
router.delete(
  '/:date/:mealType',
  [param('date').isISO8601().withMessage('Date invalide'), param('mealType').isIn(MEAL_TYPES).withMessage('Type de repas invalide')],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { count } = await prisma.mealPlanning.deleteMany({
        where: { date: toDate(req.params.date), mealType: req.params.mealType, userId: req.user.id },
      });
      if (count === 0) return res.status(404).json({ error: 'Repas non planifié' });
      res.json({ message: 'Repas retiré' });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
