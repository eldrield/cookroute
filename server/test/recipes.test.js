import { beforeEach, afterAll, describe, expect, it } from 'vitest';
import { app, prisma, request, resetDb, signedInAgent, sampleRecipe } from './helpers.js';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('Recettes : visibilité et propriété', () => {
  it('exige une connexion pour créer une recette', async () => {
    const res = await request(app).post('/api/recipes').send(sampleRecipe());
    expect(res.status).toBe(401);
  });

  it("attribue la recette à l'utilisateur connecté, quel que soit le userId envoyé", async () => {
    const { agent, user } = await signedInAgent('alice@example.com');
    const res = await agent.post('/api/recipes').send({ ...sampleRecipe(), userId: 'quelquun-dautre' });

    expect(res.status).toBe(201);
    expect(res.body.recipe.userId).toBe(user.id);
  });

  it("garde le nom tel quel (pas d'entités HTML enregistrées)", async () => {
    const { agent } = await signedInAgent('alice@example.com');
    const res = await agent.post('/api/recipes').send(sampleRecipe({ name: "L'omelette de grand-mère" }));
    expect(res.body.recipe.name).toBe("L'omelette de grand-mère");
  });

  it("cache une recette privée aux autres utilisateurs et aux visiteurs", async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe({ isPublic: false }));
    const id = body.recipe.id;

    expect((await alice.agent.get(`/api/recipes/${id}`)).status).toBe(200);
    expect((await bob.agent.get(`/api/recipes/${id}`)).status).toBe(404);
    expect((await request(app).get(`/api/recipes/${id}`)).status).toBe(404);

    const bobList = await bob.agent.get('/api/recipes');
    expect(bobList.body.recipes.map((r) => r.id)).not.toContain(id);
  });

  it("montre les recettes publiques à tout le monde", async () => {
    const alice = await signedInAgent('alice@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe({ isPublic: true }));

    const anonymous = await request(app).get('/api/recipes');
    expect(anonymous.body.recipes.map((r) => r.id)).toContain(body.recipe.id);
  });

  it("empêche de modifier ou supprimer la recette d'un autre", async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe({ isPublic: true }));
    const id = body.recipe.id;

    const update = await bob.agent.put(`/api/recipes/${id}`).send(sampleRecipe({ name: 'Piratée' }));
    expect(update.status).toBe(403);
    const del = await bob.agent.delete(`/api/recipes/${id}`);
    expect(del.status).toBe(403);

    const still = await prisma.recipe.findUnique({ where: { id } });
    expect(still.name).toBe('Pâté chinois');
  });

  it('permet au propriétaire de modifier puis supprimer sa recette', async () => {
    const alice = await signedInAgent('alice@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe());
    const id = body.recipe.id;

    const update = await alice.agent.put(`/api/recipes/${id}`).send(sampleRecipe({ name: 'Pâté chinois revisité', isPublic: true }));
    expect(update.status).toBe(200);
    expect(update.body.recipe.isPublic).toBe(true);

    expect((await alice.agent.delete(`/api/recipes/${id}`)).status).toBe(200);
    expect(await prisma.recipe.findUnique({ where: { id } })).toBeNull();
  });

  it("refuse un champ de tri arbitraire sans planter", async () => {
    const res = await request(app).get('/api/recipes?sortBy=passwordHash');
    expect(res.status).toBe(200);
  });
});
