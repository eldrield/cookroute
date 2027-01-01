import { beforeEach, afterAll, describe, expect, it } from 'vitest';
import { prisma, resetDb, signedInAgent, sampleRecipe } from './helpers.js';
import { applyPantry } from '../routes/shopping.js';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

/** Recette de 4 portions : 450 g de bœuf et 2 c. à soupe d'huile, planifiée lundi soir. */
async function plannedWeek(agent) {
  const { body } = await agent.post('/api/recipes').send(
    sampleRecipe({
      ingredients: [
        { name: 'Bœuf haché', quantity: 450, unit: 'g', packagePrice: 6.99, packageQuantity: 450, packageUnit: 'g' },
        { name: 'Huile d’olive', quantity: 2, unit: 'cuillère à soupe', packagePrice: 12, packageQuantity: 1, packageUnit: 'l' },
      ],
    }),
  );
  await agent.put('/api/planning/2026-12-07/SOIR').send({ recipeId: body.recipe.id });
  const ids = Object.fromEntries(body.recipe.ingredients.map((ri) => [ri.ingredient.name, ri.ingredientId]));
  return ids;
}

describe('Garde-manger', () => {
  it('ajoute, modifie et retire un ingrédient', async () => {
    const alice = await signedInAgent('alice@example.com');
    const ids = await plannedWeek(alice.agent);

    expect((await alice.agent.put(`/api/pantry/${ids['Huile d’olive']}`).send({})).status).toBe(200);
    let res = await alice.agent.put(`/api/pantry/${ids['Bœuf haché']}`).send({ quantity: 200, unit: 'g' });
    expect(res.body.item).toMatchObject({ quantity: 200, unit: 'g', ingredient: { name: 'Bœuf haché' } });

    res = await alice.agent.get('/api/pantry');
    expect(res.body.items.map((i) => i.ingredient.name)).toEqual(['Bœuf haché', 'Huile d’olive']);
    expect(res.body.items[1].quantity).toBeNull();

    expect((await alice.agent.delete(`/api/pantry/${ids['Bœuf haché']}`)).status).toBe(200);
    expect((await alice.agent.get('/api/pantry')).body.items).toHaveLength(1);
    expect((await alice.agent.delete(`/api/pantry/${ids['Bœuf haché']}`)).status).toBe(404);
  });

  it('retire de la liste de courses ce qui est déjà au garde-manger', async () => {
    const alice = await signedInAgent('alice@example.com');
    const ids = await plannedWeek(alice.agent);
    await alice.agent.put(`/api/pantry/${ids['Huile d’olive']}`).send({}); // toujours disponible
    await alice.agent.put(`/api/pantry/${ids['Bœuf haché']}`).send({ quantity: 0.2, unit: 'kg' }); // 200 g

    const { body } = await alice.agent.post('/api/shopping/from-planning').send({ week: '2026-12-07' });
    expect(body.list.items).toHaveLength(1);
    expect(body.list.items[0]).toMatchObject({ quantity: 250, unit: 'g' });
    // Coût réduit au prorata : 6,99 × 250/450
    expect(body.list.items[0].estimatedPrice).toBeCloseTo(3.88, 2);
    expect(body.fromPantry.map((c) => c.name).sort()).toEqual(['Bœuf haché', 'Huile d’olive']);
  });

  it('garde chaque garde-manger séparé', async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    const ids = await plannedWeek(alice.agent);
    await bob.agent.put(`/api/pantry/${ids['Bœuf haché']}`).send({});
    expect((await alice.agent.get('/api/pantry')).body.items).toHaveLength(0);
    const { body } = await alice.agent.post('/api/shopping/from-planning').send({ week: '2026-12-07' });
    expect(body.list.items).toHaveLength(2);
  });

  it('valide les entrées', async () => {
    const alice = await signedInAgent('alice@example.com');
    const ids = await plannedWeek(alice.agent);
    expect((await alice.agent.put(`/api/pantry/${ids['Bœuf haché']}`).send({ quantity: -1, unit: 'g' })).status).toBe(400);
    expect((await alice.agent.put(`/api/pantry/${ids['Bœuf haché']}`).send({ quantity: 100 })).status).toBe(400);
    expect((await alice.agent.put('/api/pantry/99999').send({})).status).toBe(404);
  });
});

describe('applyPantry', () => {
  const line = (ingredientId, quantity, unit, estimatedPrice = 10) => ({ ingredientId, quantity, unit, estimatedPrice });

  it('laisse la ligne quand les unités ne se convertissent pas', () => {
    const { lines, covered } = applyPantry([line(1, 3, 'pièce')], [{ ingredientId: 1, quantity: 100, unit: 'g' }]);
    expect(lines).toHaveLength(1);
    expect(covered).toHaveLength(0);
  });

  it('retire la ligne quand le garde-manger suffit', () => {
    const { lines, covered } = applyPantry([line(1, 500, 'ml')], [{ ingredientId: 1, quantity: 1, unit: 'l' }]);
    expect(lines).toHaveLength(0);
    expect(covered[0]).toMatchObject({ quantity: 500, unit: 'ml', always: false });
  });
});
