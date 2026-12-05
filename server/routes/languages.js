import express from 'express';
import { prisma } from '../lib/prisma.js';

const router = express.Router();

// GET /api/languages - Récupérer toutes les langues
router.get('/', async (req, res) => {
  try {
    const languages = await prisma.language.findMany({
      include: {
        country: true
      },
      orderBy: { name: 'asc' }
    });
    res.json(languages);
  } catch (error) {
    console.error('Erreur lors de la récupération des langues:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/languages/:code - Récupérer une langue par code
router.get('/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const language = await prisma.language.findUnique({
      where: { code },
      include: {
        country: true
      }
    });

    if (!language) {
      return res.status(404).json({ error: 'Langue non trouvée' });
    }

    res.json(language);
  } catch (error) {
    console.error('Erreur lors de la récupération de la langue:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/languages/:code/categories - Récupérer les traductions de catégories
router.get('/:code/categories', async (req, res) => {
  try {
    const { code } = req.params;
    const categories = await prisma.categoryTranslation.findMany({
      where: { languageCode: code },
      orderBy: { name: 'asc' }
    });

    // Transformer en objet clé-valeur pour faciliter l'utilisation
    const categoriesMap = {};
    categories.forEach(cat => {
      categoriesMap[cat.categoryKey] = cat.name;
    });

    res.json(categoriesMap);
  } catch (error) {
    console.error('Erreur lors de la récupération des catégories:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
