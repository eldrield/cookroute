import express from 'express';
import { prisma } from '../lib/prisma.js';

const router = express.Router();

// GET /api/countries - Récupérer tous les pays
router.get('/', async (req, res) => {
  try {
    const countries = await prisma.country.findMany({
      include: {
        languages: {
          orderBy: { name: 'asc' }
        }
      },
      orderBy: { name: 'asc' }
    });
    res.json(countries);
  } catch (error) {
    console.error('Erreur lors de la récupération des pays:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/countries/:code - Récupérer un pays par code
router.get('/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const country = await prisma.country.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        languages: {
          orderBy: { name: 'asc' }
        },
        stores: {
          orderBy: { name: 'asc' }
        }
      }
    });

    if (!country) {
      return res.status(404).json({ error: 'Pays non trouvé' });
    }

    res.json(country);
  } catch (error) {
    console.error('Erreur lors de la récupération du pays:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/countries/:code/stores - Récupérer les magasins d'un pays
router.get('/:code/stores', async (req, res) => {
  try {
    const { code } = req.params;
    const country = await prisma.country.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        stores: {
          orderBy: { name: 'asc' }
        }
      }
    });

    if (!country) {
      return res.status(404).json({ error: 'Pays non trouvé' });
    }

    res.json(country.stores);
  } catch (error) {
    console.error('Erreur lors de la récupération des magasins:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/countries/:code/languages - Récupérer les langues d'un pays
router.get('/:code/languages', async (req, res) => {
  try {
    const { code } = req.params;
    const country = await prisma.country.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        languages: {
          orderBy: { name: 'asc' }
        }
      }
    });

    if (!country) {
      return res.status(404).json({ error: 'Pays non trouvé' });
    }

    res.json(country.languages);
  } catch (error) {
    console.error('Erreur lors de la récupération des langues:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
