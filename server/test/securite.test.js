import { beforeEach, afterAll, describe, expect, it } from 'vitest';
import { app, prisma, request, resetDb, signedInAgent, sampleRecipe } from './helpers.js';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('Catalogue partagé des ingrédients', () => {
  it('refuse la modification à un utilisateur ordinaire, accepte un administrateur', async () => {
    const alice = await signedInAgent('alice@example.com');
    const ingredient = await prisma.ingredient.create({ data: { name: 'Farine', category: 'épicerie' } });

    const refuse = await alice.agent.put(`/api/ingredients/${ingredient.id}`).send({ name: 'Farine piégée' });
    expect(refuse.status).toBe(403);
    expect((await prisma.ingredient.findUnique({ where: { id: ingredient.id } })).name).toBe('Farine');

    await prisma.user.update({ where: { id: alice.user.id }, data: { role: 'ADMIN' } });
    const accepte = await alice.agent.put(`/api/ingredients/${ingredient.id}`).send({ name: 'Farine tout usage' });
    expect(accepte.status).toBe(200);
  });

  it('ne révèle pas les noms des recettes privées des autres', async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    await alice.agent.post('/api/recipes').send(sampleRecipe({ name: 'Recette secrète', isPublic: false }));
    await alice.agent.post('/api/recipes').send(sampleRecipe({ name: 'Recette publique', isPublic: true }));
    const ingredient = await prisma.ingredient.findFirst({ where: { name: 'Bœuf haché' } });

    const noms = (res) => res.body.ingredient.recipeIngredients.map((ri) => ri.recipe.name).sort();
    expect(noms(await request(app).get(`/api/ingredients/${ingredient.id}`))).toEqual(['Recette publique']);
    expect(noms(await bob.agent.get(`/api/ingredients/${ingredient.id}`))).toEqual(['Recette publique']);
    expect(noms(await alice.agent.get(`/api/ingredients/${ingredient.id}`))).toEqual(['Recette publique', 'Recette secrète']);
    expect((await bob.agent.get(`/api/ingredients/${ingredient.id}`)).body.ingredient._count.recipeIngredients).toBe(1);
  });
});

describe('Mes données (Loi 25)', () => {
  it('exporte seulement les données du compte connecté', async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    await alice.agent.post('/api/recipes').send(sampleRecipe({ name: 'À Alice' }));
    await bob.agent.post('/api/recipes').send(sampleRecipe({ name: 'À Bob' }));

    const res = await alice.agent.get('/api/users/me/export');
    expect(res.status).toBe(200);
    expect(res.body.compte.email).toBe('alice@example.com');
    expect(res.body.compte.passwordHash).toBeUndefined();
    expect(res.body.recettes.map((r) => r.name)).toEqual(['À Alice']);
    expect((await request(app).get('/api/users/me/export')).status).toBe(401);
  });

  it('supprime le compte et ses recettes', async () => {
    const alice = await signedInAgent('alice@example.com');
    await alice.agent.post('/api/recipes').send(sampleRecipe());
    expect((await alice.agent.delete('/api/users/me')).status).toBe(200);
    expect(await prisma.user.count({ where: { email: 'alice@example.com' } })).toBe(0);
    expect(await prisma.recipe.count()).toBe(0);
  });
});
