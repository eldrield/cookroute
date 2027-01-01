import { beforeEach, afterAll, describe, expect, it } from 'vitest';
import { prisma, resetDb, signedInAgent } from './helpers.js';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function testStore() {
  const country = await prisma.country.upsert({
    where: { code: 'CA' },
    update: {},
    create: { code: 'CA', name: 'Canada', currency: 'CAD', currencySymbol: '$' },
  });
  return prisma.store.upsert({
    where: { name_countryId: { name: 'Épicerie test', countryId: country.id } },
    update: {},
    create: { name: 'Épicerie test', countryId: country.id },
  });
}

describe('Ingrédients : prix et calories', () => {
  it('enregistre le prix de base, les calories et les prix par magasin', async () => {
    const store = await testStore();
    const { agent } = await signedInAgent('alice@example.com');
    const res = await agent.post('/api/ingredients').send({
      name: 'Farine',
      category: 'other',
      basePrice: '4.50',
      baseQuantity: '2',
      baseUnit: 'kg',
      calories: '364',
      caloriesQuantity: '100',
      caloriesUnit: 'g',
      prices: [{ storeId: store.id, price: 3.99, quantity: 2, unit: 'kg' }],
    });

    expect(res.status).toBe(201);
    const saved = await prisma.ingredient.findUnique({ where: { name: 'Farine' }, include: { prices: true } });
    expect(Number(saved.basePrice)).toBe(4.5);
    expect(saved.baseUnit).toBe('kg');
    expect(saved.calories).toBe(364);
    expect(saved.caloriesUnit).toBe('g');
    expect(saved.prices).toHaveLength(1);
    expect(Number(saved.prices[0].price)).toBe(3.99);
  });

  it('prend le prix magasin le moins cher comme prix de base s’il manque', async () => {
    const store = await testStore();
    const { agent } = await signedInAgent('alice@example.com');
    await agent.post('/api/ingredients').send({
      name: 'Sucre',
      prices: [{ storeId: store.id, price: 2.49, quantity: 1, unit: 'kg' }],
    });
    const saved = await prisma.ingredient.findUnique({ where: { name: 'Sucre' } });
    expect(Number(saved.basePrice)).toBe(2.49);
    expect(saved.baseUnit).toBe('kg');
  });

  it('garde les champs absents lors d’une modification partielle (admin)', async () => {
    const { agent, user } = await signedInAgent('alice@example.com');
    await prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
    const { body } = await agent.post('/api/ingredients').send({ name: 'Beurre', basePrice: 6, baseQuantity: 454, baseUnit: 'g' });
    const res = await agent.put(`/api/ingredients/${body.ingredient.id}`).send({ name: 'Beurre salé', category: 'dairy' });

    expect(res.status).toBe(200);
    expect(res.body.ingredient.name).toBe('Beurre salé');
    expect(Number(res.body.ingredient.basePrice)).toBe(6);
  });

  it('refuse un prix négatif', async () => {
    const { agent } = await signedInAgent('alice@example.com');
    const res = await agent.post('/api/ingredients').send({ name: 'Sel', basePrice: -1 });
    expect(res.status).toBe(400);
  });
});

describe('Recettes : coût depuis le catalogue', () => {
  it('renvoie le prix catalogue avec chaque ingrédient de recette', async () => {
    const { agent } = await signedInAgent('alice@example.com');
    await agent.post('/api/ingredients').send({ name: 'Riz', basePrice: 5, baseQuantity: 2, baseUnit: 'kg' });
    const { body } = await agent.post('/api/recipes').send({
      name: 'Riz nature',
      ingredients: [{ name: 'Riz', quantity: 500, unit: 'g' }],
    });
    const res = await agent.get(`/api/recipes/${body.recipe.id}`);
    const { recipeCost } = await import('../../shared/recipeMath.js');
    expect(recipeCost(res.body.recipe)).toBeCloseTo(1.25);
  });
});
