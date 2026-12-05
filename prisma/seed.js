// Données de démonstration de CookRoute.
// Utilisation : npm run db:seed (idempotent : peut être relancé sans dupliquer les données)
// Les prix sont indicatifs et fictifs ; les enseignes servent seulement d'exemples réalistes.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEMO_EMAIL = 'demo@cookroute.app';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'demo-cookroute';
const SYSTEM_EMAIL = 'recettes@cookroute.app'; // propriétaire des recettes publiques, sans mot de passe

// [nom, catégorie, prix du paquet ($), quantité du paquet, unité, calories pour 100 g/ml ou par pièce]
const INGREDIENTS = [
  ['Bœuf haché mi-maigre', 'meat', 6.99, 450, 'g', 250],
  ['Poitrines de poulet', 'meat', 12.99, 900, 'g', 165],
  ['Poulet entier', 'meat', 14.5, 1800, 'g', 215],
  ['Œufs', 'dairy', 4.29, 12, 'pièce', 72],
  ['Lait 2 %', 'dairy', 5.49, 2000, 'ml', 50],
  ['Beurre', 'dairy', 5.99, 454, 'g', 717],
  ['Fromage cheddar', 'dairy', 7.49, 400, 'g', 403],
  ['Pommes de terre', 'vegetables', 4.99, 4540, 'g', 77],
  ['Oignons', 'vegetables', 3.49, 1360, 'g', 40],
  ['Carottes', 'vegetables', 2.99, 1360, 'g', 41],
  ['Céleri', 'vegetables', 2.79, 500, 'g', 16],
  ['Ail', 'vegetables', 1.49, 100, 'g', 149],
  ['Champignons blancs', 'vegetables', 2.99, 227, 'g', 22],
  ['Tomates', 'vegetables', 3.99, 680, 'g', 18],
  ['Concombre', 'vegetables', 1.29, 1, 'pièce', 45],
  ['Poivron rouge', 'vegetables', 1.99, 1, 'pièce', 31],
  ['Maïs en crème (conserve)', 'vegetables', 1.79, 398, 'ml', 72],
  ['Tomates broyées (conserve)', 'vegetables', 2.49, 796, 'ml', 32],
  ['Spaghetti', 'grains', 2.29, 900, 'g', 371],
  ['Quinoa', 'grains', 6.99, 900, 'g', 368],
  ['Farine tout usage', 'grains', 4.49, 2500, 'g', 364],
  ['Bouillon de poulet', 'grains', 2.99, 900, 'ml', 5],
  ['Huile d’olive', 'oils', 9.99, 1000, 'ml', 884],
  ['Sirop d’érable', 'spices', 8.99, 540, 'ml', 260],
  ['Sel et poivre', 'spices', 2.99, 500, 'g', 0],
  ['Herbes de Provence', 'spices', 3.49, 30, 'g', 0],
  ['Citron', 'fruits', 0.89, 1, 'pièce', 17],
];

// Recettes publiques : [nom, description, préparation, cuisson, portions, difficulté, ingrédients [nom, quantité], étapes]
const RECIPES = [
  [
    'Pâté chinois',
    'Le classique québécois : bœuf, maïs en crème et purée gratinée.',
    25, 35, 6, 'FACILE',
    [['Bœuf haché mi-maigre', 450], ['Oignons', 150], ['Maïs en crème (conserve)', 398], ['Pommes de terre', 1200], ['Beurre', 45], ['Lait 2 %', 125], ['Sel et poivre', 5]],
    ['Faire cuire les pommes de terre 20 minutes dans l’eau salée, puis les réduire en purée avec le beurre et le lait.', 'Faire revenir l’oignon et le bœuf haché, saler et poivrer.', 'Dans un plat, étager le bœuf, le maïs puis la purée.', 'Cuire 30 minutes au four à 190 °C.'],
  ],
  [
    'Spaghetti bolognaise',
    'Une sauce mijotée simple, idéale pour les soirs de semaine.',
    15, 45, 4, 'FACILE',
    [['Spaghetti', 450], ['Bœuf haché mi-maigre', 450], ['Tomates broyées (conserve)', 796], ['Oignons', 150], ['Ail', 10], ['Carottes', 100], ['Huile d’olive', 15], ['Herbes de Provence', 3]],
    ['Faire revenir oignon, ail et carotte dans l’huile.', 'Ajouter le bœuf et le faire dorer.', 'Ajouter les tomates et les herbes, laisser mijoter 40 minutes.', 'Cuire les pâtes et servir avec la sauce.'],
  ],
  [
    'Omelette aux champignons',
    'Prête en 15 minutes, parfaite pour un dîner rapide.',
    5, 10, 2, 'FACILE',
    [['Œufs', 4], ['Champignons blancs', 150], ['Beurre', 15], ['Fromage cheddar', 40], ['Sel et poivre', 2]],
    ['Faire sauter les champignons dans le beurre.', 'Battre les œufs, saler et poivrer.', 'Verser sur les champignons, ajouter le fromage et plier l’omelette.'],
  ],
  [
    'Poulet rôti aux légumes',
    'Un repas du dimanche qui se prépare presque seul.',
    20, 90, 6, 'MOYEN',
    [['Poulet entier', 1800], ['Pommes de terre', 800], ['Carottes', 400], ['Oignons', 200], ['Ail', 15], ['Huile d’olive', 30], ['Citron', 1], ['Herbes de Provence', 5]],
    ['Préchauffer le four à 200 °C.', 'Frotter le poulet d’huile, d’ail, de citron et d’herbes.', 'Disposer les légumes autour du poulet.', 'Rôtir environ 1 h 30, jusqu’à ce que le jus soit clair.'],
  ],
  [
    'Salade de quinoa croquante',
    'Fraîche et colorée, elle se garde trois jours au frigo.',
    20, 15, 4, 'FACILE',
    [['Quinoa', 200], ['Concombre', 1], ['Poivron rouge', 1], ['Tomates', 200], ['Citron', 1], ['Huile d’olive', 30], ['Sel et poivre', 3]],
    ['Cuire le quinoa 15 minutes et le laisser refroidir.', 'Couper les légumes en petits dés.', 'Mélanger avec le jus de citron et l’huile, assaisonner.'],
  ],
  [
    'Soupe poulet et légumes',
    'Réconfortante, avec ce qui reste au frigo.',
    15, 35, 6, 'FACILE',
    [['Poitrines de poulet', 400], ['Bouillon de poulet', 1800], ['Carottes', 200], ['Céleri', 150], ['Oignons', 150], ['Ail', 10]],
    ['Faire revenir oignon, céleri et carotte.', 'Ajouter le bouillon et le poulet, mijoter 25 minutes.', 'Effilocher le poulet et le remettre dans la soupe.'],
  ],
  [
    'Crêpes au sirop d’érable',
    'Le déjeuner de fin de semaine par excellence.',
    10, 20, 4, 'MOYEN',
    [['Farine tout usage', 250], ['Œufs', 3], ['Lait 2 %', 500], ['Beurre', 30], ['Sirop d’érable', 125]],
    ['Mélanger farine, œufs et lait jusqu’à obtenir une pâte lisse.', 'Laisser reposer 15 minutes.', 'Cuire les crêpes dans une poêle beurrée.', 'Servir avec le sirop d’érable.'],
  ],
];

const STORES = {
  CA: ['Metro', 'IGA', 'Maxi', 'Super C', 'Provigo', 'Walmart', 'Costco'],
  FR: ['Carrefour', 'E.Leclerc', 'Auchan', 'Intermarché', 'Monoprix'],
};
// Écart de prix par enseigne (fictif) : les enseignes « escompte » sont un peu moins chères
const STORE_FACTOR = { Metro: 1.06, IGA: 1.05, Maxi: 0.93, 'Super C': 0.92, Provigo: 1.04, Walmart: 0.95, Costco: 0.88 };

async function main() {
  // Pays et langues
  const canada = await prisma.country.upsert({
    where: { code: 'CA' }, update: {},
    create: { code: 'CA', name: 'Canada', currency: 'CAD', currencySymbol: '$' },
  });
  const france = await prisma.country.upsert({
    where: { code: 'FR' }, update: {},
    create: { code: 'FR', name: 'France', currency: 'EUR', currencySymbol: '€' },
  });
  for (const [code, name, flag, countryId] of [
    ['fr-CA', 'Français (Canada)', '🇨🇦', canada.id],
    ['en-CA', 'English (Canada)', '🇨🇦', canada.id],
    ['fr-FR', 'Français (France)', '🇫🇷', france.id],
    ['en-FR', 'English (France)', '🇫🇷', france.id],
  ]) {
    await prisma.language.upsert({ where: { code }, update: {}, create: { code, name, flagEmoji: flag, countryId } });
  }

  // Magasins
  const stores = {};
  for (const [countryCode, names] of Object.entries(STORES)) {
    const countryId = countryCode === 'CA' ? canada.id : france.id;
    for (const name of names) {
      stores[name] = await prisma.store.upsert({
        where: { name_countryId: { name, countryId } }, update: {},
        create: { name, countryId },
      });
    }
  }

  // Ingrédients + prix par magasin (Canada)
  const ingredients = {};
  for (const [name, category, price, quantity, unit, calories] of INGREDIENTS) {
    const ing = await prisma.ingredient.upsert({
      where: { name },
      update: {},
      create: {
        name, category,
        basePrice: price, baseQuantity: quantity, baseUnit: unit,
        calories, caloriesQuantity: unit === 'pièce' ? 1 : 100, caloriesUnit: unit === 'pièce' ? 'pièce' : unit,
      },
    });
    ingredients[name] = { ...ing, price, quantity, unit, calories };
    for (const store of STORES.CA) {
      const storePrice = Math.round(price * STORE_FACTOR[store] * 100) / 100;
      await prisma.ingredientPrice.upsert({
        where: { ingredientId_storeId: { ingredientId: ing.id, storeId: stores[store].id } },
        update: { price: storePrice, pricePerUnit: storePrice / quantity },
        create: {
          ingredientId: ing.id, storeId: stores[store].id,
          price: storePrice, quantity, unit, pricePerUnit: storePrice / quantity,
        },
      });
    }
  }

  // Comptes : un compte « système » (sans mot de passe, connexion impossible) possède les recettes
  // publiques, pour qu'aucun visiteur ne puisse les supprimer ; un compte de démo pour essayer l'app.
  const system = await prisma.user.upsert({
    where: { email: SYSTEM_EMAIL }, update: {},
    create: { email: SYSTEM_EMAIL, name: 'CookRoute', countryId: canada.id, languageCode: 'fr-CA' },
  });
  const demo = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12) },
    create: {
      email: DEMO_EMAIL, name: 'Compte démo', countryId: canada.id, languageCode: 'fr-CA',
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
    },
  });

  // Recettes publiques (recréées à chaque exécution pour rester à jour)
  await prisma.recipe.deleteMany({ where: { userId: system.id } });
  const created = [];
  for (const [name, description, prepTime, cookTime, servings, difficulty, items, steps] of RECIPES) {
    created.push(
      await prisma.recipe.create({
        data: {
          name, description, prepTime, cookTime, servings, difficulty,
          isPublic: true, userId: system.id,
          ingredients: {
            create: items.map(([ingName, qty]) => {
              const ing = ingredients[ingName];
              if (!ing) throw new Error(`Ingrédient inconnu dans la recette « ${name} » : ${ingName}`);
              return {
                ingredientId: ing.id, quantity: qty, unit: ing.unit,
                packagePrice: ing.price, packageQuantity: ing.quantity, packageUnit: ing.unit,
                calories: ing.calories, caloriesQuantity: ing.unit === 'pièce' ? 1 : 100, caloriesUnit: ing.unit,
              };
            }),
          },
          steps: { create: steps.map((description, i) => ({ stepNumber: i + 1, description, timeMinutes: 0 })) },
        },
      }),
    );
  }

  // Une recette privée et un planning pour le compte de démo
  await prisma.recipe.deleteMany({ where: { userId: demo.id } });
  await prisma.mealPlanning.deleteMany({ where: { userId: demo.id } });
  await prisma.shoppingList.deleteMany({ where: { userId: demo.id } });
  await prisma.recipe.create({
    data: {
      name: 'Gruau du matin de la démo', description: 'Une recette privée : seul le compte démo la voit.',
      prepTime: 5, cookTime: 5, servings: 1, difficulty: 'FACILE', isPublic: false, userId: demo.id,
      ingredients: { create: [{ ingredientId: ingredients['Lait 2 %'].id, quantity: 250, unit: 'ml', packagePrice: 5.49, packageQuantity: 2000, packageUnit: 'ml' }] },
      steps: { create: [{ stepNumber: 1, description: 'Chauffer le lait et y cuire les flocons 5 minutes.' }] },
    },
  });
  const monday = new Date();
  monday.setUTCHours(0, 0, 0, 0);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const plan = [[0, 'SOIR', 0], [1, 'SOIR', 1], [2, 'MIDI', 4], [3, 'SOIR', 5], [5, 'MATIN', 6], [6, 'SOIR', 3]];
  for (const [day, mealType, recipeIndex] of plan) {
    const date = new Date(monday);
    date.setUTCDate(monday.getUTCDate() + day);
    await prisma.mealPlanning.create({ data: { date, mealType, userId: demo.id, recipeId: created[recipeIndex].id } });
  }

  console.log(`✅ Démo prête : ${INGREDIENTS.length} ingrédients, ${created.length} recettes publiques, compte ${DEMO_EMAIL}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
