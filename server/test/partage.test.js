import { beforeEach, afterAll, describe, expect, it } from 'vitest';
import { app, prisma, request, resetDb, signedInAgent, sampleRecipe } from './helpers.js';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

/** Alice planifie un repas et génère sa liste de la semaine du 7 décembre. */
async function aliceWithList() {
  const alice = await signedInAgent('alice@example.com');
  const { body } = await alice.agent.post('/api/recipes').send(sampleRecipe());
  await alice.agent.put('/api/planning/2026-12-07/SOIR').send({ recipeId: body.recipe.id });
  const res = await alice.agent.post('/api/shopping/from-planning').send({ week: '2026-12-07' });
  return { alice, list: res.body.list };
}

describe('Liste de courses partagée', () => {
  it('se lit et se coche par lien, sans compte', async () => {
    const { alice, list } = await aliceWithList();
    const share = await alice.agent.post(`/api/shopping/${list.id}/share`);
    expect(share.status).toBe(201);
    const { token } = share.body;
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    // Demander encore renvoie le même lien
    expect((await alice.agent.post(`/api/shopping/${list.id}/share`)).body.token).toBe(token);

    const anon = request(app);
    const shared = await anon.get(`/api/shared/${token}`);
    expect(shared.status).toBe(200);
    expect(shared.body.list.items[0].ingredient.name).toBe('Bœuf haché');
    // Rien sur la propriétaire de la liste
    expect(JSON.stringify(shared.body)).not.toMatch(/alice|userId|email/);

    const itemId = shared.body.list.items[0].id;
    expect((await anon.patch(`/api/shared/${token}/items/${itemId}`).send({ isPurchased: true })).status).toBe(200);
    const own = await alice.agent.get(`/api/shopping/${list.id}`);
    expect(own.body.list.items[0].isPurchased).toBe(true);
  });

  it('ne fonctionne plus une fois le partage arrêté', async () => {
    const { alice, list } = await aliceWithList();
    const { token } = (await alice.agent.post(`/api/shopping/${list.id}/share`)).body;
    await alice.agent.delete(`/api/shopping/${list.id}/share`);
    expect((await request(app).get(`/api/shared/${token}`)).status).toBe(404);
  });

  it('refuse un faux lien et un article d’une autre liste', async () => {
    const { alice, list } = await aliceWithList();
    const { token } = (await alice.agent.post(`/api/shopping/${list.id}/share`)).body;
    expect((await request(app).get('/api/shared/pas-un-jeton')).status).toBe(400);
    expect((await request(app).get(`/api/shared/${'a'.repeat(32)}`)).status).toBe(404);

    const bob = await signedInAgent('bob@example.com');
    const { body } = await bob.agent.post('/api/recipes').send(sampleRecipe());
    await bob.agent.put('/api/planning/2026-12-07/SOIR').send({ recipeId: body.recipe.id });
    const bobList = (await bob.agent.post('/api/shopping/from-planning').send({ week: '2026-12-07' })).body.list;
    const res = await request(app).patch(`/api/shared/${token}/items/${bobList.items[0].id}`).send({ isPurchased: true });
    expect(res.status).toBe(404);
  });

  it('seule la propriétaire peut partager sa liste', async () => {
    const { list } = await aliceWithList();
    const bob = await signedInAgent('bob@example.com');
    expect((await bob.agent.post(`/api/shopping/${list.id}/share`)).status).toBe(404);
  });

  it('garde le lien et les articles cochés quand la liste est régénérée', async () => {
    const { alice, list } = await aliceWithList();
    const { token } = (await alice.agent.post(`/api/shopping/${list.id}/share`)).body;
    await request(app).patch(`/api/shared/${token}/items/${list.items[0].id}`).send({ isPurchased: true });

    const again = await alice.agent.post('/api/shopping/from-planning').send({ week: '2026-12-07' });
    expect(again.body.list.shareToken).toBe(token);
    expect(again.body.list.items[0].isPurchased).toBe(true);
    expect((await request(app).get(`/api/shared/${token}`)).body.list.items[0].isPurchased).toBe(true);
  });
});
