import request from 'supertest';
import app from '../app.js';
import { prisma } from '../lib/prisma.js';

/** Vide toutes les tables entre deux tests. */
export async function resetDb() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE pantry_items, saved_recipes, shopping_list_items, shopping_lists, meal_planning, recipe_steps, recipe_ingredients, recipes, ingredient_prices, ingredient_translations, ingredients, users RESTART IDENTITY CASCADE',
  );
}

/** Crée un compte et renvoie un agent supertest qui garde le cookie de session. */
export async function signedInAgent(email, password = 'motdepasse-solide') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ email, password, name: email.split('@')[0] });
  if (res.status !== 201) throw new Error(`Inscription impossible (${res.status}) : ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.user };
}

export const sampleRecipe = (overrides = {}) => ({
  name: 'Pâté chinois',
  description: 'Recette de test',
  prepTime: 20,
  cookTime: 30,
  servings: 4,
  difficulty: 'FACILE',
  isPublic: false,
  ingredients: [{ name: 'Bœuf haché', quantity: 450, unit: 'g', packagePrice: 6.99, packageQuantity: 450, packageUnit: 'g' }],
  steps: [{ description: 'Tout mélanger.' }],
  ...overrides,
});

export { app, prisma, request };
