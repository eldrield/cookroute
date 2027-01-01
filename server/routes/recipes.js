import express from 'express';
import { body, param } from 'express-validator';
import { prisma } from '../lib/prisma.js';
import logger from '../lib/logger.js';
import { handleValidationErrors } from '../lib/validation.js';
import { requireAuth } from '../middleware/auth.js';
import rateLimit from 'express-rate-limit';
import { IS_PROD } from '../lib/env.js';
import { fetchPublicHtml, FetchError } from '../lib/safeFetch.js';
import { recipeDraftFromHtml } from '../lib/recipeImport.js';

const router = express.Router();

// Remplaçable dans les tests (aucun accès réseau)
export const importFetcher = { fetch: (url) => fetchPublicHtml(url) };

// Validation pour la création/modification de recettes
const validateRecipe = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Le nom de la recette est requis (1-255 caractères)'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 5000 })
    .withMessage('La description ne peut pas dépasser 5000 caractères'),
  body('prepTime')
    .optional()
    .isInt({ min: 0, max: 1440 })
    .withMessage('Le temps de préparation doit être entre 0 et 1440 minutes'),
  body('cookTime')
    .optional()
    .isInt({ min: 0, max: 1440 })
    .withMessage('Le temps de cuisson doit être entre 0 et 1440 minutes'),
  body('servings')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Le nombre de portions doit être entre 1 et 50'),
  body('difficulty')
    .optional()
    .isIn(['FACILE', 'MOYEN', 'DIFFICILE'])
    .withMessage('La difficulté doit être FACILE, MOYEN ou DIFFICILE'),
  body('isPublic')
    .optional()
    .isBoolean()
    .withMessage('isPublic doit être un booléen'),
  body('ingredients')
    .optional()
    .isArray()
    .withMessage('Les ingrédients doivent être un tableau'),
  body('ingredients.*.name')
    .if(body('ingredients').exists())
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Le nom de l\'ingrédient est requis'),
  body('ingredients.*.quantity')
    .if(body('ingredients').exists())
    .isFloat({ min: 0 })
    .withMessage('La quantité doit être positive'),
  body('ingredients.*.unit')
    .if(body('ingredients').exists())
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('L\'unité est requise'),
  body('steps')
    .optional()
    .isArray()
    .withMessage('Les étapes doivent être un tableau'),
  body('steps.*.description')
    .if(body('steps').exists())
    .trim()
    .isLength({ min: 1, max: 5000 })
    .withMessage('La description de l\'étape est requise'),
  body('steps.*.time')
    .if(body('steps').exists())
    .optional()
    .isInt({ min: 0, max: 1440 })
    .withMessage('Le temps de l\'étape doit être entre 0 et 1440 minutes')
];

// Champs autorisés pour le tri (jamais un nom de champ arbitraire venu de l'URL)
const SORTABLE_FIELDS = ['createdAt', 'name', 'prepTime', 'cookTime', 'difficulty'];

// Une recette est visible si elle est publique ou si elle appartient à l'utilisateur connecté
const canView = (recipe, user) => recipe.isPublic || (user && recipe.userId === user.id);

/** Charge la recette et vérifie que l'utilisateur connecté en est le propriétaire. */
async function loadOwnRecipe(req, res) {
  const recipe = await prisma.recipe.findUnique({ where: { id: parseInt(req.params.id) } });
  if (!recipe || !canView(recipe, req.user)) {
    res.status(404).json({ error: 'Recette non trouvée' });
    return null;
  }
  if (recipe.userId !== req.user.id && req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Vous ne pouvez modifier que vos propres recettes.' });
    return null;
  }
  return recipe;
}

// GET /api/recipes - Récupérer toutes les recettes
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 10, search, difficulty, sortBy = 'createdAt', sortOrder = 'desc', mine } = req.query;

    const take = Math.min(Math.max(parseInt(limit) || 10, 1), 100);
    const skip = (Math.max(parseInt(page) || 1, 1) - 1) * take;

    // Construction des filtres
    const where = {};

    // Visibilité : recettes publiques + recettes de l'utilisateur connecté.
    // ?mine=true : uniquement les recettes de l'utilisateur connecté.
    if (req.user && mine === 'true') {
      where.userId = req.user.id;
    } else if (req.user) {
      where.OR = [{ userId: req.user.id }, { isPublic: true }];
    } else {
      where.isPublic = true;
    }
    
    if (search) {
      const searchCondition = {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } }
        ]
      };
      
      // Combiner avec les conditions existantes
      if (where.OR) {
        where.AND = [
          { OR: where.OR },
          searchCondition
        ];
        delete where.OR;
      } else {
        where.AND = [{ ...where }, searchCondition];
        delete where.isPublic;
        delete where.userId;
      }
    }
    
    if (difficulty) {
      if (where.AND) {
        where.AND.push({ difficulty: difficulty.toUpperCase() });
      } else {
        where.difficulty = difficulty.toUpperCase();
      }
    }
    
    // Construction du tri
    const field = SORTABLE_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
    const orderBy = { [field]: sortOrder === 'asc' ? 'asc' : 'desc' };
    
    const [recipes, total] = await Promise.all([
      prisma.recipe.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          ingredients: {
            include: {
              ingredient: true
            }
          },
          steps: {
            orderBy: { stepNumber: 'asc' }
          },
          _count: {
            select: {
              ingredients: true,
              steps: true
            }
          }
        }
      }),
      prisma.recipe.count({ where })
    ]);
    
    logger.info(`Récupération de ${recipes.length} recettes`, {
      page: parseInt(page),
      limit: take,
      total,
      search,
      difficulty
    });
    
    res.json({
      recipes,
      pagination: {
        page: parseInt(page),
        limit: take,
        total,
        pages: Math.ceil(total / take)
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la récupération des recettes:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

// Inclusions communes : ingrédients (avec le catalogue, pour les prix) et étapes dans l'ordre
const fullRecipe = {
  ingredients: { include: { ingredient: true }, orderBy: { id: 'asc' } },
  steps: { orderBy: { stepNumber: 'asc' } },
};

// GET /api/recipes/saved - Mes recettes sauvegardées (favoris), encore visibles
router.get('/saved', requireAuth, async (req, res, next) => {
  try {
    const saved = await prisma.savedRecipe.findMany({
      where: { userId: req.user.id, recipe: { OR: [{ isPublic: true }, { userId: req.user.id }] } },
      include: { recipe: { include: fullRecipe } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ recipes: saved.map((s) => s.recipe) });
  } catch (err) {
    next(err);
  }
});

// PUT /api/recipes/:id/save - Sauvegarder une recette visible (publique ou à soi)
router.put('/:id/save', requireAuth, [param('id').isInt({ min: 1 }).withMessage('ID invalide').toInt()],
  handleValidationErrors, async (req, res, next) => {
    try {
      const recipe = await prisma.recipe.findUnique({ where: { id: req.params.id } });
      if (!recipe || !canView(recipe, req.user)) return res.status(404).json({ error: 'Recette non trouvée' });
      await prisma.savedRecipe.upsert({
        where: { userId_recipeId: { userId: req.user.id, recipeId: recipe.id } },
        update: {},
        create: { userId: req.user.id, recipeId: recipe.id },
      });
      res.json({ message: 'Recette sauvegardée', saved: true });
    } catch (err) {
      next(err);
    }
  });

// DELETE /api/recipes/:id/save - Retirer une recette de mes sauvegardes
router.delete('/:id/save', requireAuth, [param('id').isInt({ min: 1 }).withMessage('ID invalide').toInt()],
  handleValidationErrors, async (req, res, next) => {
    try {
      await prisma.savedRecipe.deleteMany({ where: { userId: req.user.id, recipeId: req.params.id } });
      res.json({ message: 'Recette retirée des sauvegardes', saved: false });
    } catch (err) {
      next(err);
    }
  });

// GET /api/recipes/:id - Récupérer une recette par ID
router.get('/:id', [
  param('id').isInt({ min: 1 }).withMessage('ID invalide')
], handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    
    const recipe = await prisma.recipe.findUnique({
      where: { id: parseInt(id) },
      include: {
        ingredients: {
          include: {
            ingredient: true
          },
          orderBy: { id: 'asc' }
        },
        steps: {
          orderBy: { stepNumber: 'asc' }
        }
      }
    });
    
    if (!recipe || !canView(recipe, req.user)) {
      return res.status(404).json({
        error: 'Recette non trouvée',
        timestamp: new Date().toISOString()
      });
    }
    
    res.json({
      recipe,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la récupération de la recette:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

// POST /api/recipes - Créer une nouvelle recette
// Importer une recette depuis l'adresse d'une page web : renvoie un brouillon, rien n'est enregistré.
// Le serveur ouvre une adresse donnée par l'utilisateur : voir lib/safeFetch.js (protection SSRF).
const importLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: IS_PROD ? 20 : 10000,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `import-${req.user.id}`, // après requireAuth : toujours connecté
  message: { error: 'Trop d’imports d’affilée, réessayez dans quelques minutes.' },
});

router.post(
  '/import',
  requireAuth,
  importLimiter,
  [body('url').isString().trim().isLength({ min: 8, max: 2000 }).withMessage('Adresse invalide')],
  handleValidationErrors,
  async (req, res) => {
    let page;
    try {
      page = await importFetcher.fetch(req.body.url);
    } catch (err) {
      if (err instanceof FetchError) return res.status(err.status).json({ error: err.message });
      logger.error('Import de recette :', err);
      return res.status(502).json({ error: 'Impossible de lire cette page' });
    }
    const catalog = await prisma.ingredient.findMany({ select: { id: true, name: true, category: true } });
    const draft = recipeDraftFromHtml(page.body, catalog);
    if (!draft) {
      return res.status(422).json({ error: 'Aucune recette lisible sur cette page. Essayez un site de recettes connu.' });
    }
    res.json({ draft: { ...draft, sourceUrl: page.url } });
  },
);

router.post('/', requireAuth, validateRecipe, handleValidationErrors, async (req, res) => {
  try {
    const { name, description, prepTime, cookTime, servings, difficulty, isPublic, ingredients = [], steps = [] } = req.body;
    
    // Transaction pour créer la recette avec ses ingrédients et étapes
    const result = await prisma.$transaction(async (tx) => {
      // Créer la recette
      const recipe = await tx.recipe.create({
        data: {
          name,
          description,
          prepTime: prepTime || 0,
          cookTime: cookTime || 0,
          servings: servings || 1,
          difficulty: difficulty || 'FACILE',
          isPublic: isPublic !== undefined ? isPublic : false,
          userId: req.user.id
        }
      });
      
      // Créer ou récupérer les ingrédients et les lier à la recette
      if (ingredients.length > 0) {
        for (const ingredientData of ingredients) {
          // Créer ou récupérer l'ingrédient
          const ingredient = await tx.ingredient.upsert({
            where: { name: ingredientData.name },
            update: {},
            create: {
              name: ingredientData.name,
              category: ingredientData.category || null
            }
          });
          
          // Lier l'ingrédient à la recette
          await tx.recipeIngredient.create({
            data: {
              recipeId: recipe.id,
              ingredientId: ingredient.id,
              quantity: ingredientData.quantity,
              unit: ingredientData.unit,
              packagePrice: ingredientData.packagePrice || null,
              packageQuantity: ingredientData.packageQuantity || null,
              packageUnit: ingredientData.packageUnit || null,
              calories: ingredientData.calories || null,
              caloriesQuantity: ingredientData.caloriesQuantity || null,
              caloriesUnit: ingredientData.caloriesUnit || null
            }
          });
        }
      }
      
      // Créer les étapes
      if (steps.length > 0) {
        for (let i = 0; i < steps.length; i++) {
          await tx.recipeStep.create({
            data: {
              recipeId: recipe.id,
              stepNumber: i + 1,
              description: steps[i].description,
              timeMinutes: steps[i].time || 0
            }
          });
        }
      }
      
      return recipe;
    });
    
    // Récupérer la recette complète
    const completeRecipe = await prisma.recipe.findUnique({
      where: { id: result.id },
      include: {
        ingredients: {
          include: {
            ingredient: true
          }
        },
        steps: {
          orderBy: { stepNumber: 'asc' }
        }
      }
    });
    
    logger.info(`Nouvelle recette créée: ${name}`, { id: result.id });
    
    res.status(201).json({
      message: 'Recette créée avec succès',
      recipe: completeRecipe,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la création de la recette:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

// PUT /api/recipes/:id - Modifier une recette
router.put('/:id', requireAuth, [
  param('id').isInt({ min: 1 }).withMessage('ID invalide'),
  ...validateRecipe
], handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, prepTime, cookTime, servings, difficulty, isPublic, ingredients = [], steps = [] } = req.body;

    const existingRecipe = await loadOwnRecipe(req, res);
    if (!existingRecipe) return;
    
    // Transaction pour modifier la recette
    const result = await prisma.$transaction(async (tx) => {
      // Modifier la recette
      const recipe = await tx.recipe.update({
        where: { id: parseInt(id) },
        data: {
          name,
          description,
          prepTime: prepTime || 0,
          cookTime: cookTime || 0,
          servings: servings || 1,
          difficulty: difficulty || 'FACILE',
          ...(isPublic !== undefined ? { isPublic } : {})
        }
      });
      
      // Supprimer les anciens ingrédients et étapes
      await tx.recipeIngredient.deleteMany({
        where: { recipeId: parseInt(id) }
      });
      await tx.recipeStep.deleteMany({
        where: { recipeId: parseInt(id) }
      });
      
      // Recréer les ingrédients
      if (ingredients.length > 0) {
        for (const ingredientData of ingredients) {
          const ingredient = await tx.ingredient.upsert({
            where: { name: ingredientData.name },
            update: {},
            create: {
              name: ingredientData.name,
              category: ingredientData.category || null
            }
          });
          
          await tx.recipeIngredient.create({
            data: {
              recipeId: recipe.id,
              ingredientId: ingredient.id,
              quantity: ingredientData.quantity,
              unit: ingredientData.unit,
              packagePrice: ingredientData.packagePrice || null,
              packageQuantity: ingredientData.packageQuantity || null,
              packageUnit: ingredientData.packageUnit || null,
              calories: ingredientData.calories || null,
              caloriesQuantity: ingredientData.caloriesQuantity || null,
              caloriesUnit: ingredientData.caloriesUnit || null
            }
          });
        }
      }
      
      // Recréer les étapes
      if (steps.length > 0) {
        for (let i = 0; i < steps.length; i++) {
          await tx.recipeStep.create({
            data: {
              recipeId: recipe.id,
              stepNumber: i + 1,
              description: steps[i].description,
              timeMinutes: steps[i].time || 0
            }
          });
        }
      }
      
      return recipe;
    });
    
    // Récupérer la recette complète
    const completeRecipe = await prisma.recipe.findUnique({
      where: { id: result.id },
      include: {
        ingredients: {
          include: {
            ingredient: true
          }
        },
        steps: {
          orderBy: { stepNumber: 'asc' }
        }
      }
    });
    
    logger.info(`Recette modifiée: ${name}`, { id: parseInt(id) });
    
    res.json({
      message: 'Recette modifiée avec succès',
      recipe: completeRecipe,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la modification de la recette:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

// DELETE /api/recipes/:id - Supprimer une recette
router.delete('/:id', requireAuth, [
  param('id').isInt({ min: 1 }).withMessage('ID invalide')
], handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;

    const recipe = await loadOwnRecipe(req, res);
    if (!recipe) return;
    
    await prisma.recipe.delete({
      where: { id: parseInt(id) }
    });
    
    logger.info(`Recette supprimée: ${recipe.name}`, { id: parseInt(id) });
    
    res.json({
      message: 'Recette supprimée avec succès',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la suppression de la recette:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;
