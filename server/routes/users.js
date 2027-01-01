import express from 'express';
import { body } from 'express-validator';
import { prisma } from '../lib/prisma.js';
import logger from '../lib/logger.js';
import { handleValidationErrors } from '../lib/validation.js';
import { requireAuth, clearSessionCookie } from '../middleware/auth.js';

// Toutes les routes portent sur le compte connecté (/me) : impossible de lire
// ou modifier le compte de quelqu'un d'autre en changeant un identifiant dans l'URL.
const router = express.Router();
router.use(requireAuth);

const DEMO_EMAIL = 'demo@cookroute.app';

const withRelations = { country: true, language: true };

const toPublic = (user) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
  subscriptionPlan: user.subscriptionPlan,
  countryId: user.countryId,
  languageCode: user.languageCode,
  country: user.country,
  language: user.language,
});

// GET /api/users/me
router.get('/me', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, include: withRelations });
    res.json({ user: toPublic(user) });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/me — nom, pays, langue
router.put(
  '/me',
  [
    body('name').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
    body('countryId').optional({ values: 'null' }).isInt({ min: 1 }).toInt(),
    body('languageCode').optional({ values: 'null' }).isLength({ min: 2, max: 5 }),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { name, countryId, languageCode } = req.body;

      if (countryId) {
        const country = await prisma.country.findUnique({ where: { id: countryId } });
        if (!country) return res.status(400).json({ error: 'Pays non trouvé' });
      }
      if (languageCode) {
        const language = await prisma.language.findUnique({ where: { code: languageCode } });
        if (!language) return res.status(400).json({ error: 'Langue non trouvée' });
      }

      const user = await prisma.user.update({
        where: { id: req.user.id },
        data: {
          ...(name !== undefined && { name: name || null }),
          ...(countryId !== undefined && { countryId: countryId || null }),
          ...(languageCode !== undefined && { languageCode: languageCode || null }),
        },
        include: withRelations,
      });
      res.json({ message: 'Préférences mises à jour', user: toPublic(user) });
    } catch (err) {
      next(err);
    }
  },
);

// GET /api/users/me/export — copie de toutes les données du compte (droit d'accès et de portabilité, Loi 25)
router.get('/me/export', async (req, res, next) => {
  try {
    const [user, recipes, mealPlannings, shoppingLists, saved, pantry] = await Promise.all([
      prisma.user.findUnique({ where: { id: req.user.id }, include: withRelations }),
      prisma.recipe.findMany({
        where: { userId: req.user.id },
        include: { ingredients: { include: { ingredient: { select: { name: true } } } }, steps: true },
      }),
      prisma.mealPlanning.findMany({ where: { userId: req.user.id }, include: { recipe: { select: { name: true } } } }),
      prisma.shoppingList.findMany({
        where: { userId: req.user.id },
        include: { items: { include: { ingredient: { select: { name: true } } } } },
      }),
      prisma.savedRecipe.findMany({ where: { userId: req.user.id }, include: { recipe: { select: { name: true } } } }),
      prisma.pantryItem.findMany({ where: { userId: req.user.id }, include: { ingredient: { select: { name: true } } } }),
    ]);
    res.setHeader('Content-Disposition', 'attachment; filename="cookroute-mes-donnees.json"');
    res.json({
      exporteLe: new Date().toISOString(),
      compte: { ...toPublic(user), createdAt: user.createdAt },
      recettes: recipes,
      planification: mealPlannings,
      listesEpicerie: shoppingLists,
      recettesSauvegardees: saved.map((r) => ({ recette: r.recipe.name, le: r.createdAt })),
      gardeManger: pantry.map((p) => ({ ingredient: p.ingredient.name, quantite: p.quantity, unite: p.unit })),
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/users/me — supprime le compte et ses données personnelles
router.delete('/me', async (req, res, next) => {
  try {
    if (req.user.email === DEMO_EMAIL) {
      return res.status(403).json({ error: 'Le compte de démonstration ne peut pas être supprimé.' });
    }
    await prisma.$transaction([
      prisma.mealPlanning.deleteMany({ where: { userId: req.user.id } }),
      prisma.shoppingList.deleteMany({ where: { userId: req.user.id } }),
      prisma.recipe.deleteMany({ where: { userId: req.user.id } }),
      prisma.user.delete({ where: { id: req.user.id } }),
    ]);
    clearSessionCookie(res);
    logger.info('Compte supprimé', { userId: req.user.id });
    res.json({ message: 'Compte supprimé' });
  } catch (err) {
    next(err);
  }
});

export default router;
