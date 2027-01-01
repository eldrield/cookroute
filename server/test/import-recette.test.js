import { beforeEach, afterAll, afterEach, describe, expect, it } from 'vitest';
import { app, prisma, request, resetDb, signedInAgent } from './helpers.js';
import { checkUrl, isPublicAddress, safeLookup, fetchPublicHtml } from '../lib/safeFetch.js';
import { parseIngredientLine, isoDurationToMinutes, recipeDraftFromHtml, matchIngredient } from '../lib/recipeImport.js';
import { importFetcher } from '../routes/recipes.js';

// Page de recette inventée pour les tests (données schema.org comme sur les vrais sites)
const page = (recipe) => `<!doctype html><html><head><title>x</title>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage' }, recipe] })}</script>
</head><body><h1>Recette</h1></body></html>`;

const SOUPE = {
  '@type': ['Recipe'],
  name: 'Soupe à l&#39;oignon gratinée',
  description: '<p>Un classique &amp; réconfortant.</p>',
  recipeYield: ['4 portions', '4'],
  prepTime: 'PT20M',
  cookTime: 'PT1H15M',
  recipeIngredient: [
    '6 oignons jaunes, émincés finement',
    '2 c. à soupe de beurre',
    '1 ½ tasse de bouillon de bœuf',
    '250 g de fromage gruyère râpé',
    "1 lb d'épinards",
    'Sel et poivre',
    '3 gousses d’ail',
    '1 pincée de muscade',
    'Quelque chose d’introuvable',
  ],
  recipeInstructions: [
    { '@type': 'HowToSection', name: 'Soupe', itemListElement: [{ '@type': 'HowToStep', text: 'Faire revenir les oignons dans le beurre.' }] },
    { '@type': 'HowToStep', text: 'Ajouter le bouillon et laisser mijoter.' },
    'Gratiner au four.',
  ],
};

const CATALOG = [
  { id: 1, name: 'Oignon', category: 'vegetables' },
  { id: 2, name: 'Beurre', category: 'dairy' },
  { id: 3, name: 'Bouillon de bœuf', category: 'other' },
  { id: 4, name: 'Gruyère', category: 'dairy' },
  { id: 5, name: 'Épinards', category: 'vegetables' },
  { id: 6, name: 'Sel', category: 'spices' },
  { id: 7, name: 'Ail', category: 'vegetables' },
  { id: 8, name: 'Muscade', category: 'spices' },
  { id: 9, name: 'Bouillon de poulet', category: 'other' },
];

describe('Import par lien : protection du réseau interne', () => {
  it('refuse les adresses locales, privées et réservées', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '0:0:0:0:0:ffff:10.0.0.1', '::ffff:a9fe:a9fe', '224.0.0.1']) {
      expect(isPublicAddress(ip), ip).toBe(false);
    }
    expect(isPublicAddress('93.184.216.34')).toBe(true);
    expect(isPublicAddress('2606:4700::1111')).toBe(true);
    expect(isPublicAddress('::ffff:93.184.216.34')).toBe(true);
  });

  it('refuse les mauvaises adresses avant même de se connecter', () => {
    for (const url of [
      'file:///etc/passwd', 'ftp://exemple.com/', 'http://localhost/', 'http://127.0.0.1/', 'http://[::1]/',
      'http://2130706433/', 'http://0x7f.1/', 'http://169.254.169.254/latest/meta-data/', 'http://exemple.com:8080/',
      'http://user:pass@exemple.com/', 'http://10.0.0.5/', 'http://srv.internal/', 'pas une adresse',
    ]) {
      expect(() => checkUrl(url), url).toThrow();
    }
    expect(checkUrl('https://www.ricardocuisine.com/recettes/1').hostname).toBe('www.ricardocuisine.com');
  });

  it("refuse un nom de domaine qui pointe vers le réseau interne (vérifié à la connexion)", async () => {
    // « localtest.me » et ses sous-domaines pointent vers 127.0.0.1 dans le DNS public ; ici on
    // vérifie le même chemin sans réseau : le lookup de la connexion refuse une IP privée.
    const err = await new Promise((resolve) => safeLookup('127.0.0.1', {}, (e) => resolve(e)));
    expect(err?.message).toMatch(/pas autorisée/);
    await expect(fetchPublicHtml('http://127.0.0.1:80/')).rejects.toThrow(/pas autorisée/);
  });
});

describe('Import par lien : lecture de la recette', () => {
  it('lit les durées ISO 8601', () => {
    expect(isoDurationToMinutes('PT1H30M')).toBe(90);
    expect(isoDurationToMinutes('P0DT45M')).toBe(45);
    expect(isoDurationToMinutes('PT')).toBe(0);
    expect(isoDurationToMinutes('n’importe quoi')).toBe(0);
  });

  it('découpe les lignes d’ingrédients (quantité, unité, nom)', () => {
    expect(parseIngredientLine('1 ½ tasse de bouillon de bœuf')).toMatchObject({ quantity: 1.5, unit: 'tasse', name: 'bouillon de bœuf' });
    expect(parseIngredientLine('2 c. à soupe de beurre')).toMatchObject({ quantity: 2, unit: 'cuillère à soupe', name: 'beurre' });
    expect(parseIngredientLine('250g de farine')).toMatchObject({ quantity: 250, unit: 'g', name: 'farine' });
    expect(parseIngredientLine('1/2 c.à.c. de sel')).toMatchObject({ quantity: 0.5, unit: 'cuillère à café', name: 'sel' });
    expect(parseIngredientLine("1 lb d'épinards")).toMatchObject({ quantity: 453.6, unit: 'g', name: 'épinards' });
    expect(parseIngredientLine('2 à 3 carottes, en dés')).toMatchObject({ quantity: 2, unit: 'pièce', name: 'carottes' });
    expect(parseIngredientLine('1 boîte (398 ml) de tomates')).toMatchObject({ quantity: 1, unit: 'pièce', name: 'tomates' });
    expect(parseIngredientLine('Sel et poivre')).toMatchObject({ quantity: null, unit: null, name: 'Sel et poivre' });
  });

  it('associe au catalogue le nom le plus précis', () => {
    expect(matchIngredient('oignons jaunes', CATALOG)?.id).toBe(1);
    expect(matchIngredient('bouillon de poulet maison', CATALOG)?.id).toBe(9);
    expect(matchIngredient('fromage gruyère râpé', CATALOG)?.id).toBe(4);
    expect(matchIngredient('licorne', CATALOG)).toBeNull();
  });

  it('construit un brouillon complet à partir de la page', () => {
    const draft = recipeDraftFromHtml(page(SOUPE), CATALOG);
    expect(draft).toMatchObject({
      name: "Soupe à l'oignon gratinée",
      description: 'Un classique & réconfortant.',
      prepTime: 20,
      cookTime: 75,
      servings: 4,
    });
    expect(draft.ingredients.map((i) => [i.name, i.quantity, i.unit])).toEqual([
      ['Oignon', 6, 'pièce'],
      ['Beurre', 2, 'cuillère à soupe'],
      ['Bouillon de bœuf', 1.5, 'tasse'],
      ['Gruyère', 250, 'g'],
      ['Épinards', 453.6, 'g'],
      ['Sel', 1, 'pièce'],
      ['Ail', 3, 'gousse'],
      ['Muscade', 1, 'pincée'],
    ]);
    expect(draft.ingredients.find((i) => i.name === 'Sel').guessedQuantity).toBe(true);
    expect(draft.unmatched).toEqual(['Quelque chose d’introuvable']);
    expect(draft.steps.map((s) => s.description)).toEqual([
      'Faire revenir les oignons dans le beurre.',
      'Ajouter le bouillon et laisser mijoter.',
      'Gratiner au four.',
    ]);
  });

  it('renvoie null sans données de recette', () => {
    expect(recipeDraftFromHtml('<html><body><h1>Pas de recette</h1></body></html>', CATALOG)).toBeNull();
    expect(recipeDraftFromHtml('<script type="application/ld+json">{pas du json</script>', CATALOG)).toBeNull();
  });
});

describe('POST /api/recipes/import', () => {
  const realFetch = importFetcher.fetch;
  beforeEach(resetDb);
  afterEach(() => {
    importFetcher.fetch = realFetch;
  });
  afterAll(() => prisma.$disconnect());

  it('renvoie un brouillon relié au catalogue, sans rien enregistrer', async () => {
    await prisma.ingredient.createMany({ data: [{ name: 'Oignon' }, { name: 'Beurre' }] });
    importFetcher.fetch = async (url) => ({ body: page(SOUPE), url });
    const { agent } = await signedInAgent('alice@example.com');
    const res = await agent.post('/api/recipes/import').send({ url: 'https://exemple.com/soupe' });
    expect(res.status).toBe(200);
    expect(res.body.draft.name).toBe("Soupe à l'oignon gratinée");
    expect(res.body.draft.ingredients.map((i) => i.name)).toEqual(['Oignon', 'Beurre']);
    expect(res.body.draft.unmatched.length).toBe(7);
    expect(res.body.draft.sourceUrl).toBe('https://exemple.com/soupe');
    expect(await prisma.recipe.count()).toBe(0);
  });

  it('demande d’être connecté, et refuse les adresses internes', async () => {
    const anon = await request(app)
      .post('/api/recipes/import')
      .send({ url: 'https://exemple.com/soupe' });
    expect(anon.status).toBe(401);

    const { agent } = await signedInAgent('alice@example.com');
    const res = await agent.post('/api/recipes/import').send({ url: 'http://169.254.169.254/latest/meta-data/' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/pas autorisée/);
  });

  it('dit clairement quand la page ne contient pas de recette', async () => {
    importFetcher.fetch = async (url) => ({ body: '<html><body>Bonjour</body></html>', url });
    const { agent } = await signedInAgent('alice@example.com');
    const res = await agent.post('/api/recipes/import').send({ url: 'https://exemple.com/' });
    expect(res.status).toBe(422);
    expect(res.body.error).toMatch(/Aucune recette/);
  });
});
