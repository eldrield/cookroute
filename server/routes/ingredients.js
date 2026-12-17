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
const validateIngredient = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Le nom de l\'ingrédient est requis (1-255 caractères)'),
  body('category')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('La catégorie ne peut pas dépasser 100 caractères')
];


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
    const { name, category } = req.body;
    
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
    
    const ingredient = await prisma.ingredient.create({
      data: {
        name,
        category: category || null
      }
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
    const { name, category } = req.body;
    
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
    
    const ingredient = await prisma.ingredient.update({
      where: { id: parseInt(id) },
      data: {
        name,
        category: category || null
      }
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
