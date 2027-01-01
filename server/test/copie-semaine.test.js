import { beforeEach, afterAll, describe, expect, it } from 'vitest';
import { prisma, resetDb, signedInAgent, sampleRecipe } from './helpers.js';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function recipe(agent, overrides) {
  return (await agent.post('/api/recipes').send(sampleRecipe(overrides))).body.recipe.id;
}

describe('Réutiliser une semaine', () => {
  it('recopie recettes et portions sur les mêmes jours de la semaine choisie', async () => {
    const alice = await signedInAgent('alice@example.com');
    const a = await recipe(alice.agent, { name: 'Pâté chinois' });
    const b = await recipe(alice.agent, { name: 'Soupe aux pois' });
    await alice.agent.put('/api/planning/2026-12-07/SOIR').send({ recipeId: a, servings: 6 }); // lundi
    await alice.agent.put('/api/planning/2026-12-11/MIDI').send({ recipeId: b }); // vendredi

    const res = await alice.agent.post('/api/planning/copy').send({ from: '2026-12-07', to: '2026-12-16' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ copied: 2, skipped: 0 });

    const week = (await alice.agent.get('/api/planning?week=2026-12-14')).body.planning;
    expect(week['2026-12-14'].SOIR).toMatchObject({ recipeId: a, servings: 6 });
    expect(week['2026-12-18'].MIDI.recipe.name).toBe('Soupe aux pois');
  });

  it('garde les repas déjà prévus, sauf si on demande de les remplacer', async () => {
    const alice = await signedInAgent('alice@example.com');
    const a = await recipe(alice.agent, { name: 'Pâté chinois' });
    const b = await recipe(alice.agent, { name: 'Soupe aux pois' });
    await alice.agent.put('/api/planning/2026-12-07/SOIR').send({ recipeId: a });
    await alice.agent.put('/api/planning/2026-12-14/SOIR').send({ recipeId: b });

    let res = await alice.agent.post('/api/planning/copy').send({ from: '2026-12-07', to: '2026-12-14' });
    expect(res.body).toEqual({ copied: 0, skipped: 1 });
    let week = (await alice.agent.get('/api/planning?week=2026-12-14')).body.planning;
    expect(week['2026-12-14'].SOIR.recipeId).toBe(b);

    res = await alice.agent.post('/api/planning/copy').send({ from: '2026-12-07', to: '2026-12-14', replace: true });
    expect(res.body).toEqual({ copied: 1, skipped: 0 });
    week = (await alice.agent.get('/api/planning?week=2026-12-14')).body.planning;
    expect(week['2026-12-14'].SOIR.recipeId).toBe(a);
  });

  it('ne recopie pas une recette devenue privée chez quelqu’un d’autre, ni le planning d’un autre', async () => {
    const alice = await signedInAgent('alice@example.com');
    const bob = await signedInAgent('bob@example.com');
    const shared = await recipe(alice.agent, { isPublic: true });
    await bob.agent.put('/api/planning/2026-12-07/SOIR').send({ recipeId: shared });
    await alice.agent.put(`/api/recipes/${shared}`).send(sampleRecipe({ isPublic: false }));

    expect((await bob.agent.post('/api/planning/copy').send({ from: '2026-12-07', to: '2026-12-14' })).status).toBe(400);
    // Alice n'a rien planifié : elle ne récupère pas la semaine de Bob
    expect((await alice.agent.post('/api/planning/copy').send({ from: '2026-12-07', to: '2026-12-14' })).status).toBe(400);
  });

  it('refuse la même semaine', async () => {
    const alice = await signedInAgent('alice@example.com');
    const res = await alice.agent.post('/api/planning/copy').send({ from: '2026-12-07', to: '2026-12-09' });
    expect(res.status).toBe(400);
  });
});
