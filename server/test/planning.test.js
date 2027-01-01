import { beforeEach, afterAll, describe, expect, it } from 'vitest';
import { prisma, resetDb, signedInAgent, sampleRecipe } from './helpers.js';
import { getWeekDates } from '../routes/planning.js';
import { aggregateIngredients, estimateCost } from '../routes/shopping.js';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('Planning et liste de courses', () => {
  it('calcule la semaine du lundi au dimanche', () => {
    expect(getWeekDates('2026-12-05')).toEqual([
      '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
    ]);
    // Un dimanche appartient à la semaine qui commence le lundi précédent
    expect(getWeekDates('2026-12-06')[0]).toBe('2026-11-30');
  });

  it('garde un planning séparé pour chaque utilisateur', async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe());

    const plan = await alice.agent.put('/api/planning/2026-12-01/SOIR').send({ recipeId: body.recipe.id });
    expect(plan.status).toBe(200);

    const aliceWeek = await alice.agent.get('/api/planning?week=2026-12-01');
    expect(aliceWeek.body.planning['2026-12-01'].SOIR.recipe.name).toBe('Pâté chinois');

    const bobWeek = await bob.agent.get('/api/planning?week=2026-12-01');
    expect(bobWeek.body.totalMeals).toBe(0);
  });

  it("refuse de planifier la recette privée d'un autre", async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe({ isPublic: false }));

    const res = await bob.agent.put('/api/planning/2026-12-01/SOIR').send({ recipeId: body.recipe.id });
    expect(res.status).toBe(404);
  });

  it('génère la liste de courses de la semaine en regroupant les ingrédients', async () => {
    const alice = await signedInAgent('alice@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe());
    await alice.agent.put('/api/planning/2026-12-01/MIDI').send({ recipeId: body.recipe.id });
    await alice.agent.put('/api/planning/2026-12-02/SOIR').send({ recipeId: body.recipe.id });

    const res = await alice.agent.post('/api/shopping/from-planning').send({ week: '2026-12-01' });
    expect(res.status).toBe(201);
    expect(res.body.list.items).toHaveLength(1);
    expect(res.body.list.items[0].quantity).toBe(900); // 2 × 450 g
    expect(res.body.list.items[0].estimatedPrice).toBe(13.98);
  });

  it('régénérer la liste de la semaine la remplace au lieu de la dupliquer', async () => {
    const alice = await signedInAgent('alice@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe());
    await alice.agent.put('/api/planning/2026-12-01/MIDI').send({ recipeId: body.recipe.id });

    await alice.agent.post('/api/shopping/from-planning').send({ week: '2026-12-01' });
    await alice.agent.post('/api/shopping/from-planning').send({ week: '2026-12-01' });

    const lists = await alice.agent.get('/api/shopping');
    expect(lists.body.lists).toHaveLength(1);
  });

  it('estime un coût au prorata du paquet', () => {
    expect(estimateCost({ quantity: 225, unit: 'g', packagePrice: 6.99, packageQuantity: 450, packageUnit: 'g' })).toBe(3.5);
    expect(estimateCost({ quantity: 1, unit: 'pièce', packagePrice: null })).toBeNull();
    const lines = aggregateIngredients([
      { ingredients: [{ ingredientId: 1, unit: 'g', quantity: 100, packagePrice: 2, packageQuantity: 200, packageUnit: 'g' }] },
      { ingredients: [{ ingredientId: 1, unit: 'g', quantity: 100, packagePrice: 2, packageQuantity: 200, packageUnit: 'g' }] },
    ]);
    expect(lines).toEqual([{ ingredientId: 1, unit: 'g', quantity: 200, estimatedPrice: 2 }]);
  });

  it('additionne un même ingrédient dans des unités différentes', () => {
    expect(estimateCost({ quantity: 500, unit: 'g', packagePrice: 4, packageQuantity: 1, packageUnit: 'kg' })).toBe(2);
    const lines = aggregateIngredients([
      { ingredients: [{ ingredientId: 1, unit: 'g', quantity: 500, packagePrice: 4, packageQuantity: 1, packageUnit: 'kg' }] },
      { ingredients: [{ ingredientId: 1, unit: 'kg', quantity: 1, packagePrice: 4, packageQuantity: 1, packageUnit: 'kg' }] },
      { ingredients: [{ ingredientId: 1, unit: 'pièce', quantity: 2 }] },
    ]);
    expect(lines).toEqual([
      { ingredientId: 1, unit: 'g', quantity: 1500, estimatedPrice: 6 },
      { ingredientId: 1, unit: 'pièce', quantity: 2, estimatedPrice: null },
    ]);
  });
});
