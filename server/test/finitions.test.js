import { beforeEach, afterAll, describe, expect, it } from 'vitest';
import { prisma, resetDb, signedInAgent, sampleRecipe } from './helpers.js';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('Recettes sauvegardées', () => {
  it('sauvegarde et retire une recette publique d’un autre', async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe({ isPublic: true }));

    expect((await bob.agent.put(`/api/recipes/${body.recipe.id}/save`)).status).toBe(200);
    // Sauvegarder deux fois ne crée pas de doublon
    await bob.agent.put(`/api/recipes/${body.recipe.id}/save`);
    let saved = await bob.agent.get('/api/recipes/saved');
    expect(saved.body.recipes.map((r) => r.name)).toEqual(['Pâté chinois']);
    expect(saved.body.recipes[0].ingredients[0].ingredient.name).toBe('Bœuf haché');

    await bob.agent.delete(`/api/recipes/${body.recipe.id}/save`);
    saved = await bob.agent.get('/api/recipes/saved');
    expect(saved.body.recipes).toHaveLength(0);
  });

  it('refuse de sauvegarder la recette privée d’un autre', async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe({ isPublic: false }));
    expect((await bob.agent.put(`/api/recipes/${body.recipe.id}/save`)).status).toBe(404);
  });

  it('retire la recette des sauvegardes si elle redevient privée', async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe({ isPublic: true }));
    await bob.agent.put(`/api/recipes/${body.recipe.id}/save`);
    await alice.agent.put(`/api/recipes/${body.recipe.id}`).send(sampleRecipe({ isPublic: false }));
    expect((await bob.agent.get('/api/recipes/saved')).body.recipes).toHaveLength(0);
  });

  it('demande d’être connecté', async () => {
    const alice = await signedInAgent('alice@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe({ isPublic: true }));
    const { default: request } = await import('supertest');
    const { default: app } = await import('../app.js');
    expect((await request(app).put(`/api/recipes/${body.recipe.id}/save`)).status).toBe(401);
  });
});

describe('Modifier et supprimer une recette', () => {
  it('le propriétaire modifie et supprime sa recette, un autre ne peut pas', async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe({ isPublic: true }));
    const id = body.recipe.id;

    expect((await bob.agent.put(`/api/recipes/${id}`).send(sampleRecipe({ name: 'Volée' }))).status).toBe(403);
    expect((await bob.agent.delete(`/api/recipes/${id}`)).status).toBe(403);

    const edit = await alice.agent.put(`/api/recipes/${id}`).send(sampleRecipe({ name: 'Pâté chinois maison', servings: 6 }));
    expect(edit.status).toBe(200);
    expect(edit.body.recipe.name).toBe('Pâté chinois maison');
    expect(edit.body.recipe.servings).toBe(6);

    expect((await alice.agent.delete(`/api/recipes/${id}`)).status).toBe(200);
    expect(await prisma.recipe.count()).toBe(0);
  });
});

describe('Portions par repas', () => {
  it('garde les portions choisies et met la liste de courses à l’échelle', async () => {
    const alice = await signedInAgent('alice@example.com');
    // Recette pour 4 : 450 g de bœuf à 6,99 $
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe());
    const id = body.recipe.id;

    const plan = await alice.agent.put('/api/planning/2026-12-01/SOIR').send({ recipeId: id, servings: 6 });
    expect(plan.status).toBe(200);
    expect(plan.body.meal.servings).toBe(6);

    // Changer de recette sans préciser les portions les garde
    await alice.agent.put('/api/planning/2026-12-01/SOIR').send({ recipeId: id });
    const week = await alice.agent.get('/api/planning?week=2026-12-01');
    expect(week.body.planning['2026-12-01'].SOIR.servings).toBe(6);

    await alice.agent.put('/api/planning/2026-12-02/MIDI').send({ recipeId: id, servings: 2 });
    const list = await alice.agent.post('/api/shopping/from-planning').send({ week: '2026-12-01' });
    expect(list.status).toBe(201);
    // 6/4 × 450 + 2/4 × 450 = 675 + 225 = 900 g
    expect(list.body.list.items[0].quantity).toBe(900);
    expect(list.body.list.items[0].estimatedPrice).toBeCloseTo(13.98, 1);
  });

  it('refuse un nombre de portions invalide et accepte null (portions de la recette)', async () => {
    const alice = await signedInAgent('alice@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe());
    expect((await alice.agent.put('/api/planning/2026-12-01/SOIR').send({ recipeId: body.recipe.id, servings: 0 })).status).toBe(400);
    const res = await alice.agent.put('/api/planning/2026-12-01/SOIR').send({ recipeId: body.recipe.id, servings: null });
    expect(res.status).toBe(200);
    expect(res.body.meal.servings).toBeNull();
  });
});

describe('Export des données', () => {
  it('inclut les recettes sauvegardées', async () => {
    const alice = await signedInAgent('alice@example.com');
    const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe());
    await alice.agent.put(`/api/recipes/${body.recipe.id}/save`);
    const res = await alice.agent.get('/api/users/me/export');
    expect(res.body.recettesSauvegardees.map((r) => r.recette)).toEqual(['Pâté chinois']);
  });
});
