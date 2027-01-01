import { normalizeUnit } from '../../shared/recipeMath.js';

// Lecture d'une recette dans une page web, à partir des données structurées schema.org
// (JSON-LD « Recipe ») que la plupart des sites de recettes publient.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ocirc: 'ô', ecirc: 'ê', icirc: 'î', ucirc: 'û', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', rsquo: '’', lsquo: '‘', hellip: '…' };

export function decodeEntities(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(parseInt(d, 10)))
    .replace(/&([a-z]+\d*);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}
const safeChar = (code) => (code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '');

/** Texte brut : sans balises, entités décodées, espaces réduits. */
export function cleanText(s) {
  if (s == null) return '';
  return decodeEntities(decodeEntities(String(s)).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Durée ISO 8601 (PT1H30M, P0DT45M) → minutes. */
export function isoDurationToMinutes(value) {
  if (typeof value !== 'string') return 0;
  const m = value.trim().match(/^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (!m) return 0;
  const [, d = 0, h = 0, min = 0, s = 0] = m;
  return Math.min(1440, Math.round(Number(d) * 1440 + Number(h) * 60 + Number(min) + Number(s) / 60));
}

const asArray = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const isRecipe = (node) => node && typeof node === 'object' && asArray(node['@type']).some((t) => String(t).toLowerCase() === 'recipe');

function findRecipe(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 6) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipe(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (isRecipe(node)) return node;
  for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
    const found = findRecipe(node[key], depth + 1);
    if (found) return found;
  }
  return null;
}

/** Objet schema.org Recipe trouvé dans la page, ou null. */
export function extractRecipeJsonLd(html) {
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(html))) {
    let data;
    try {
      data = JSON.parse(match[1].trim().replace(/^<!--|-->$/g, ''));
    } catch {
      continue;
    }
    const recipe = findRecipe(data);
    if (recipe) return recipe;
  }
  return null;
}

function instructionsOf(value, out = []) {
  for (const item of asArray(value)) {
    if (typeof item === 'string') {
      // Une seule chaîne : une étape par ligne ou par paragraphe
      item
        .replace(/<\/(p|li)>|<br\s*\/?>/gi, '\n')
        .split(/\n+/)
        .map(cleanText)
        .filter(Boolean)
        .forEach((t) => out.push(t));
    } else if (item && typeof item === 'object') {
      if (item.itemListElement) instructionsOf(item.itemListElement, out);
      else {
        const text = cleanText(item.text ?? item.name ?? '');
        if (text) out.push(text);
      }
    }
  }
  return out;
}

function firstInt(value) {
  for (const v of asArray(value)) {
    const m = String(v).match(/\d+/);
    if (m) return Number(m[0]);
  }
  return null;
}

// --- Lignes d'ingrédients --------------------------------------------------------------

const FRACTIONS = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅕': '1/5' };

// Unités reconnues en tête de ligne (après la quantité), de la plus longue à la plus courte.
const UNIT_WORDS = [
  'cuillères à soupe', 'cuillère à soupe', 'cuillères à café', 'cuillère à café', 'cuillères à thé', 'cuillère à thé',
  'c. à soupe', 'c. à café', 'c. à thé', 'c. à s.', 'c. à c.', 'c. à t.', 'c.à.s.', 'c.à.c.', 'c.à.t.', 'c.s.', 'c.c.', 'c.t.',
  'càs', 'càc', 'càt', 'tbsp', 'tsp', 'tablespoons', 'tablespoon', 'teaspoons', 'teaspoon',
  'kilogrammes', 'kilogramme', 'grammes', 'gramme', 'millilitres', 'millilitre', 'centilitres', 'centilitre', 'décilitres', 'décilitre', 'litres', 'litre',
  'livres', 'livre', 'onces', 'once', 'tasses', 'tasse', 'cups', 'cup', 'verres', 'verre', 'pincées', 'pincée', 'gousses', 'gousse',
  'tranches', 'tranche', 'bottes', 'botte', 'bouquets', 'bouquet', 'boîtes', 'boîte', 'conserves', 'conserve',
  'kg', 'mg', 'lbs', 'lb', 'oz', 'ml', 'cl', 'dl', 'g', 'l',
];
const UNIT_MAP = {
  'c. à s.': 'cuillère à soupe', 'c.à.s.': 'cuillère à soupe', 'c.s.': 'cuillère à soupe', tablespoon: 'cuillère à soupe', tablespoons: 'cuillère à soupe',
  'c. à c.': 'cuillère à café', 'c. à t.': 'cuillère à café', 'c.à.c.': 'cuillère à café', 'c.à.t.': 'cuillère à café', 'c.c.': 'cuillère à café', 'c.t.': 'cuillère à café', càt: 'cuillère à café', teaspoon: 'cuillère à café', teaspoons: 'cuillère à café',
  pincées: 'pincée', gousses: 'gousse', tranches: 'tranche', bottes: 'botte', bouquets: 'bouquet', boîtes: 'pièce', boîte: 'pièce', conserves: 'pièce', conserve: 'pièce',
};
// Unités du formulaire de recette ; les autres sont converties.
const FORM_UNITS = new Set(['pièce', 'g', 'kg', 'ml', 'l', 'cl', 'cuillère à soupe', 'cuillère à café', 'tasse', 'verre', 'pincée', 'gousse', 'tranche', 'botte', 'bouquet']);
const CONVERT = { lb: ['g', 453.6], oz: ['g', 28.35], mg: ['g', 0.001], dl: ['ml', 100] };

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const UNIT_RE = new RegExp(`^(${UNIT_WORDS.map(escapeRe).join('|')})(?=[\\s.,)(]|$)`, 'i');

function parseNumber(text) {
  // « 1 1/2 », « 1/2 », « 1,5 », « 2-3 » (on garde le premier nombre)
  const m = text.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)|^(\d+)\s*\/\s*(\d+)|^(\d+(?:[.,]\d+)?)/);
  if (!m) return null;
  let value;
  if (m[1]) value = Number(m[1]) + (Number(m[3]) ? Number(m[2]) / Number(m[3]) : 0);
  else if (m[4]) value = Number(m[5]) ? Number(m[4]) / Number(m[5]) : NaN;
  else value = Number(m[6].replace(',', '.'));
  let rest = text.slice(m[0].length);
  rest = rest.replace(/^\s*(?:-|à|to)\s*\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?/, ''); // fourchette « 2 à 3 »
  return Number.isFinite(value) && value > 0 ? { value, rest } : null;
}

/** « 2 ½ tasses de farine tout usage, tamisée » → { quantity, unit, name, raw }. */
export function parseIngredientLine(line) {
  const raw = cleanText(line);
  let text = raw.replace(/[½¼¾⅓⅔⅛⅜⅝⅞⅕]/g, (f) => ` ${FRACTIONS[f]}`).replace(/\s+/g, ' ').trim();
  text = text.replace(/^(\d+)\s+(\d+\/\d+)/, '$1 $2');

  let quantity = null;
  let unit = null;
  const num = parseNumber(text);
  if (num) {
    quantity = num.value;
    text = num.rest.trim();
    text = text.replace(/^\([^)]*\)\s*/, ''); // « 1 (398 ml) boîte » → on garde « boîte »
    const u = text.match(UNIT_RE);
    if (u) {
      const word = u[1].toLowerCase();
      unit = UNIT_MAP[word] ?? normalizeUnit(word);
      text = text.slice(u[0].length).replace(/^\.?\s*/, '');
    }
  }
  if (unit && CONVERT[unit]) {
    const [to, factor] = CONVERT[unit];
    quantity = Math.round(quantity * factor * 10) / 10;
    unit = to;
  }
  if (unit && !FORM_UNITS.has(unit)) unit = 'pièce';

  let name = text
    .replace(/\([^)]*\)/g, ' ')
    .trim()
    .replace(/^(?:de\s+la\s+|de\s+l['’]\s*|des\s+|du\s+|de\s+|d['’]\s*|of\s+)/i, '')
    .split(/,|;| ou | or /i)[0]
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) name = raw;
  return { raw, quantity, unit: quantity ? unit ?? 'pièce' : null, name: name.slice(0, 255) };
}

// --- Correspondance avec le catalogue ----------------------------------------------------

const STOP = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'a', 'au', 'aux', 'et', 'en', 'frais', 'fraiche', 'fraiches']);

export function normalizeName(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length > 3 ? w.replace(/(s|x)$/, '') : w));
}

/** Ingrédient du catalogue qui correspond le mieux au nom lu, ou null. */
export function matchIngredient(name, catalog) {
  const words = normalizeName(name).filter((w) => !STOP.has(w));
  if (!words.length) return null;
  const joined = ` ${words.join(' ')} `;
  let best = null;
  let bestScore = 0;
  for (const ing of catalog) {
    const cw = normalizeName(ing.name).filter((w) => !STOP.has(w));
    if (!cw.length) continue;
    const phrase = ` ${cw.join(' ')} `;
    let score = 0;
    if (phrase === joined) score = 1000;
    else if (joined.includes(phrase)) score = 100 + phrase.length;
    if (score > bestScore) {
      best = ing;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Brouillon de recette à partir du HTML d'une page.
 * Renvoie null si la page ne contient pas de recette lisible.
 */
export function recipeDraftFromHtml(html, catalog = []) {
  const r = extractRecipeJsonLd(html);
  if (!r) return null;
  const name = cleanText(r.name).slice(0, 255);
  if (!name) return null;

  const prep = isoDurationToMinutes(r.prepTime);
  let cook = isoDurationToMinutes(r.cookTime);
  const total = isoDurationToMinutes(r.totalTime);
  if (!prep && !cook && total) cook = total;

  const ingredients = [];
  const unmatched = [];
  for (const line of asArray(r.recipeIngredient ?? r.ingredients).slice(0, 80)) {
    if (typeof line !== 'string' || !cleanText(line)) continue;
    const parsed = parseIngredientLine(line);
    const match = matchIngredient(parsed.name, catalog);
    if (match && !ingredients.some((i) => i.ingredientId === match.id)) {
      ingredients.push({
        ingredientId: match.id,
        name: match.name,
        category: match.category ?? null,
        quantity: parsed.quantity ?? 1,
        unit: parsed.unit ?? 'pièce',
        raw: parsed.raw,
        guessedQuantity: parsed.quantity == null,
      });
    } else if (!match) {
      unmatched.push(parsed.raw);
    }
  }

  const steps = instructionsOf(r.recipeInstructions)
    .slice(0, 60)
    .map((description) => ({ description: description.slice(0, 5000), time: 0 }));

  return {
    name,
    description: cleanText(r.description).slice(0, 5000),
    prepTime: prep,
    cookTime: cook,
    servings: Math.min(50, Math.max(1, firstInt(r.recipeYield) ?? 4)),
    ingredients,
    unmatched,
    steps,
  };
}
