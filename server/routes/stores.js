import express from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// GET /api/stores - Récupérer tous les magasins (filtrés par pays utilisateur)
router.get('/', async (req, res) => {
  try {
    const { country } = req.query; // Optionnel: filtrer par pays
    
    const whereClause = {};
    if (country) {
      whereClause.country = { code: country.toUpperCase() };
    }

    const stores = await prisma.store.findMany({
      where: whereClause,
      include: {
        country: true
      },
      orderBy: {
        name: 'asc'
      }
    });
    res.json(stores);
  } catch (error) {
    console.error('Erreur lors de la récupération des magasins:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/stores/:id - Récupérer un magasin par ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const store = await prisma.store.findUnique({
      where: { id: parseInt(id) },
      include: {
        ingredientPrices: {
          include: {
            ingredient: true
          }
        }
      }
    });

    if (!store) {
      return res.status(404).json({ error: 'Magasin non trouvé' });
    }

    res.json(store);
  } catch (error) {
    console.error('Erreur lors de la récupération du magasin:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /api/stores - Créer un nouveau magasin
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { name, description, website, countryId, countryCode } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Le nom du magasin est requis' });
    }

    let finalCountryId = countryId;
    
    // Si countryCode est fourni au lieu de countryId
    if (!finalCountryId && countryCode) {
      const country = await prisma.country.findUnique({
        where: { code: countryCode.toUpperCase() }
      });
      if (!country) {
        return res.status(400).json({ error: 'Code pays invalide' });
      }
      finalCountryId = country.id;
    }

    if (!finalCountryId) {
      return res.status(400).json({ error: 'Le pays est requis (countryId ou countryCode)' });
    }

    const store = await prisma.store.create({
      data: {
        name,
        description,
        website,
        countryId: finalCountryId
      },
      include: {
        country: true
      }
    });

    res.status(201).json(store);
  } catch (error) {
    console.error('Erreur lors de la création du magasin:', error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Un magasin avec ce nom existe déjà dans ce pays' });
    }
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PUT /api/stores/:id - Mettre à jour un magasin
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, website } = req.body;

    const store = await prisma.store.update({
      where: { id: parseInt(id) },
      data: {
        name,
        description,
        website
      }
    });

    res.json(store);
  } catch (error) {
    console.error('Erreur lors de la mise à jour du magasin:', error);
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Magasin non trouvé' });
    }
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Un magasin avec ce nom existe déjà' });
    }
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// DELETE /api/stores/:id - Supprimer un magasin
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.store.delete({
      where: { id: parseInt(id) }
    });

    res.status(204).send();
  } catch (error) {
    console.error('Erreur lors de la suppression du magasin:', error);
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Magasin non trouvé' });
    }
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
