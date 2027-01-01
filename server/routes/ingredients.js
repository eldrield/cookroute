import express from 'express';
import { body, param } from 'express-validator';
import { prisma } from '../lib/prisma.js';
import logger from '../lib/logger.js';
import { handleValidationErrors } from '../lib/validation.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

/** Recettes visibles : publiques, ou appartenant à l'utilisateur connecté. */
const visibleRecipes = (user) => ({
  OR: [{ isPublic: true }, ...(user ? [{ userId: user.id }] : [])],
});

const router = express.Router();

// Validation pour les ingrédients
const optionalNumber = (field, label) =>
  body(field)
    .optional({ values: 'falsy' })
    .isFloat({ min: 0, max: 1000000 })
    .withMessage(`${label} doit être un nombre positif`)
    .toFloat();
const optionalUnit = (field) =>
  body(field).optional({ values: 'falsy' }).trim().isLength({ max: 20 }).withMessage('Unité invalide (20 caractères max)');

const validateIngredient = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Le nom de l\'ingrédient est requis (1-255 caractères)'),
  body('category')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('La catégorie ne peut pas dépasser 100 caractères'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 5000 }),
  optionalNumber('basePrice', 'Le prix'),
  optionalNumber('baseQuantity', 'La quantité du paquet'),
  optionalUnit('baseUnit'),
  optionalNumber('calories', 'Les calories'),
  optionalNumber('caloriesQuantity', 'La quantité de référence des calories'),
  optionalUnit('caloriesUnit'),
  body('prices').optional().isArray({ max: 50 }).withMessage('Les prix doivent être une liste'),
  body('prices.*.storeId').isInt({ min: 1 }).withMessage('Magasin invalide').toInt(),
  body('prices.*.price').isFloat({ min: 0, max: 100000 }).withMessage('Prix invalide').toFloat(),
  body('prices.*.quantity').isFloat({ gt: 0, max: 1000000 }).withMessage('Quantité invalide').toFloat(),
  body('prices.*.unit').trim().isLength({ min: 1, max: 20 }).withMessage('Unité invalide'),
];

const blankToNull = (v) => (v === undefined || v === null || v === '' ? null : v);

/**
 * Champs d'un ingrédient à enregistrer. Sans prix de base mais avec des prix par magasin,
 * le prix de base reprend le moins cher au poids/volume : c'est lui qui sert au coût des recettes.
 */
function ingredientFields(body) {
  const fields = {
    name: body.name,
    category: blankToNull(body.category),
    description: blankToNull(body.description),
    basePrice: blankToNull(body.basePrice),
    baseQuantity: blankToNull(body.baseQuantity),
    baseUnit: body.basePrice ? blankToNull(body.baseUnit) : null,
    calories: body.calories ? Math.round(body.calories) : null,
    caloriesQuantity: blankToNull(body.caloriesQuantity),
    caloriesUnit: body.calories ? blankToNull(body.caloriesUnit) : null,
  };
  const prices = body.prices ?? [];
  if (!fields.basePrice && prices.length > 0) {
    const cheapest = [...prices].sort((a, b) => a.price / a.quantity - b.price / b.quantity)[0];
    fields.basePrice = cheapest.price;
    fields.baseQuantity = cheapest.quantity;
    fields.baseUnit = cheapest.unit;
  }
  return fields;
}

/** Données des prix par magasin (une ligne par magasin). */
const priceRows = (ingredientId, prices = []) =>
  [...new Map(prices.map((p) => [p.storeId, p])).values()].map((p) => ({
    ingredientId,
    storeId: p.storeId,
    price: p.price,
    quantity: p.quantity,
    unit: p.unit,
    pricePerUnit: Math.round((p.price / p.quantity) * 100) / 100,
  }));

// GET /api/ingredients - Récupérer tous les ingrédients
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 50, search, category, sortBy = 'name', sortOrder = 'asc' } = req.query;
    
    const take = Math.min(Math.max(parseInt(limit) || 50, 1), 200);
    const skip = (Math.max(parseInt(page) || 1, 1) - 1) * take;
    
    // Construction des filtres
    const where = {};
    if (search) {
      where.name = { contains: search, mode: 'insensitive' };
    }
    if (category) {
      where.category = { contains: category, mode: 'insensitive' };
    }
    
    // Construction du tri
    const field = ['name', 'category', 'createdAt', 'basePrice'].includes(sortBy) ? sortBy : 'name';
    const orderBy = { [field]: sortOrder === 'desc' ? 'desc' : 'asc' };
    
    const [ingredients, total] = await Promise.all([
      prisma.ingredient.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          _count: {
            select: {
              recipeIngredients: true
            }
          }
        }
      }),
      prisma.ingredient.count({ where })
    ]);
    
    logger.info(`Récupération de ${ingredients.length} ingrédients`, {
      page: parseInt(page),
      limit: take,
      total,
      search,
      category
    });
    
    res.json({
      ingredients,
      pagination: {
        page: parseInt(page),
        limit: take,
        total,
        pages: Math.ceil(total / take)
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la récupération des ingrédients:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

// GET /api/ingredients/:id - Récupérer un ingrédient par ID
router.get('/:id', [
  param('id').isInt({ min: 1 }).withMessage('ID invalide')
], handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    
    const ingredient = await prisma.ingredient.findUnique({
      where: { id: parseInt(id) },
      include: {
        // Seulement les recettes publiques et celles de l'utilisateur connecté :
        // les noms des recettes privées des autres ne doivent pas apparaître.
        recipeIngredients: {
          where: { recipe: visibleRecipes(req.user) },
          include: {
            recipe: {
              select: {
                id: true,
                name: true
              }
            }
          }
        },
        _count: {
          select: {
            recipeIngredients: { where: { recipe: visibleRecipes(req.user) } }
          }
        }
      }
    });
    
    if (!ingredient) {
      return res.status(404).json({
        error: 'Ingrédient non trouvé',
        timestamp: new Date().toISOString()
      });
    }
    
    logger.info(`Récupération de l'ingrédient: ${ingredient.name}`, { id: parseInt(id) });
    
    res.json({
      ingredient,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la récupération de l\'ingrédient:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

// POST /api/ingredients - Créer un nouvel ingrédient
router.post('/', requireAuth, validateIngredient, handleValidationErrors, async (req, res) => {
  try {
    const { name } = req.body;
    
    // Vérifier si l'ingrédient existe déjà
    const existingIngredient = await prisma.ingredient.findUnique({
      where: { name }
    });
    
    if (existingIngredient) {
      return res.status(409).json({
        error: 'Un ingrédient avec ce nom existe déjà',
        timestamp: new Date().toISOString()
      });
    }
    
    const fields = ingredientFields(req.body);
    const ingredient = await prisma.$transaction(async (tx) => {
      const created = await tx.ingredient.create({ data: fields });
      const rows = priceRows(created.id, req.body.prices);
      if (rows.length > 0) await tx.ingredientPrice.createMany({ data: rows });
      return tx.ingredient.findUnique({ where: { id: created.id }, include: { prices: true } });
    });
    
    logger.info(`Nouvel ingrédient créé: ${name}`, { id: ingredient.id });
    
    res.status(201).json({
      message: 'Ingrédient créé avec succès',
      ingredient,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la création de l\'ingrédient:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

// PUT /api/ingredients/:id - Modifier un ingrédient du catalogue partagé (administrateurs seulement :
// un utilisateur, y compris le compte de démonstration public, ne peut pas changer les données des autres)
router.put('/:id', requireAdmin, [
  param('id').isInt({ min: 1 }).withMessage('ID invalide'),
  ...validateIngredient
], handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;
    
    // Vérifier que l'ingrédient existe
    const existingIngredient = await prisma.ingredient.findUnique({
      where: { id: parseInt(id) }
    });
    
    if (!existingIngredient) {
      return res.status(404).json({
        error: 'Ingrédient non trouvé',
        timestamp: new Date().toISOString()
      });
    }
    
    // Vérifier si le nouveau nom n'est pas déjà pris
    if (name !== existingIngredient.name) {
      const nameExists = await prisma.ingredient.findUnique({
        where: { name }
      });
      
      if (nameExists) {
        return res.status(409).json({
          error: 'Un ingrédient avec ce nom existe déjà',
          timestamp: new Date().toISOString()
        });
      }
    }
    
    // Les prix par magasin ne sont remplacés que s'ils sont envoyés
    const ingredient = await prisma.$transaction(async (tx) => {
      // Mise à jour partielle : un champ absent de la requête garde sa valeur
      const fields = ingredientFields(req.body);
      const derivedBase = !req.body.basePrice && (req.body.prices ?? []).length > 0;
      const data = Object.fromEntries(
        Object.entries(fields).filter(([key]) => key in req.body || (derivedBase && key.startsWith('base'))),
      );
      await tx.ingredient.update({ where: { id: parseInt(id) }, data });
      if (Array.isArray(req.body.prices)) {
        await tx.ingredientPrice.deleteMany({ where: { ingredientId: parseInt(id) } });
        const rows = priceRows(parseInt(id), req.body.prices);
        if (rows.length > 0) await tx.ingredientPrice.createMany({ data: rows });
      }
      return tx.ingredient.findUnique({ where: { id: parseInt(id) }, include: { prices: true } });
    });
    
    logger.info(`Ingrédient modifié: ${name}`, { id: parseInt(id) });
    
    res.json({
      message: 'Ingrédient modifié avec succès',
      ingredient,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la modification de l\'ingrédient:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

// DELETE /api/ingredients/:id - Supprimer un ingrédient
router.delete('/:id', requireAdmin, [
  param('id').isInt({ min: 1 }).withMessage('ID invalide')
], handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    
    const ingredient = await prisma.ingredient.findUnique({
      where: { id: parseInt(id) },
      include: {
        _count: {
          select: {
            recipeIngredients: true
          }
        }
      }
    });
    
    if (!ingredient) {
      return res.status(404).json({
        error: 'Ingrédient non trouvé',
        timestamp: new Date().toISOString()
      });
    }
    
    // Vérifier si l'ingrédient est utilisé dans des recettes
    if (ingredient._count.recipeIngredients > 0) {
      return res.status(409).json({
        error: 'Impossible de supprimer cet ingrédient car il est utilisé dans des recettes',
        usedInRecipes: ingredient._count.recipeIngredients,
        timestamp: new Date().toISOString()
      });
    }
    
    await prisma.ingredient.delete({
      where: { id: parseInt(id) }
    });
    
    logger.info(`Ingrédient supprimé: ${ingredient.name}`, { id: parseInt(id) });
    
    res.json({
      message: 'Ingrédient supprimé avec succès',
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la suppression de l\'ingrédient:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

// GET /api/ingredients/categories - Récupérer toutes les catégories
router.get('/categories/list', async (req, res) => {
  try {
    const categories = await prisma.ingredient.findMany({
      where: {
        category: {
          not: null
        }
      },
      select: {
        category: true
      },
      distinct: ['category'],
      orderBy: {
        category: 'asc'
      }
    });
    
    const categoryList = categories.map(item => item.category).filter(Boolean);
    
    logger.info(`Récupération de ${categoryList.length} catégories d'ingrédients`);
    
    res.json({
      categories: categoryList,
      count: categoryList.length,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('Erreur lors de la récupération des catégories:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

// GET /api/ingredients/:id/prices - Récupérer les prix d'un ingrédient par magasin
router.get('/:id/prices', async (req, res) => {
  try {
    const { id } = req.params;
    const { country } = req.query;
    
    // Construire la clause WHERE pour filtrer par pays si spécifié
    const whereClause = {
      ingredientId: parseInt(id)
    };
    
    if (country) {
      whereClause.store = {
        country: {
          code: country.toUpperCase()
        }
      };
    }
    
    const prices = await prisma.ingredientPrice.findMany({
      where: whereClause,
      include: {
        store: {
          include: {
            country: true
          }
        },
        ingredient: true
      },
      orderBy: {
        pricePerUnit: 'asc' // Trier par prix unitaire croissant
      }
    });
    
    res.json(prices);
  } catch (error) {
    console.error('Erreur lors de la récupération des prix:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;
