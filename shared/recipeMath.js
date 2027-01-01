// Calculs partagés par le front et l'API : conversion d'unités, coût et calories des recettes.
// Un seul endroit pour ces règles, pour que la fiche recette, le planning et la liste de
// courses affichent toujours les mêmes chiffres.

// Facteur vers l'unité de base de chaque famille (g pour la masse, ml pour le volume).
// Les mesures de cuisine sont des équivalences usuelles (cuillère à soupe = 15 ml, tasse = 250 ml).
const MASS = { mg: 0.001, g: 1, kg: 1000, oz: 28.3495, lb: 453.592 };
const VOLUME = {
  ml: 1,
  cl: 10,
  dl: 100,
  l: 1000,
  'cuillère à café': 5,
  'cuillère à soupe': 15,
  tasse: 250,
  verre: 200,
};

// Écritures courantes ramenées à une seule clé
const ALIASES = {
  gramme: 'g', grammes: 'g', gr: 'g',
  kilo: 'kg', kilogramme: 'kg', kilogrammes: 'kg',
  milligramme: 'mg', milligrammes: 'mg',
  livre: 'lb', livres: 'lb', lbs: 'lb',
  once: 'oz', onces: 'oz',
  millilitre: 'ml', millilitres: 'ml',
  centilitre: 'cl', centilitres: 'cl',
  décilitre: 'dl', décilitres: 'dl',
  litre: 'l', litres: 'l',
  'c. à café': 'cuillère à café', 'c. à thé': 'cuillère à café', 'cuillère à thé': 'cuillère à café',
  càc: 'cuillère à café', cac: 'cuillère à café', tsp: 'cuillère à café',
  'cuillères à café': 'cuillère à café', 'cuillères à thé': 'cuillère à café',
  'c. à soupe': 'cuillère à soupe', càs: 'cuillère à soupe', cas: 'cuillère à soupe', tbsp: 'cuillère à soupe',
  'cuillères à soupe': 'cuillère à soupe',
  tasses: 'tasse', cup: 'tasse', cups: 'tasse',
  verres: 'verre',
  pièces: 'pièce', piece: 'pièce', pieces: 'pièce', unité: 'pièce', unités: 'pièce', u: 'pièce',
};

/** Forme normalisée d'une unité (minuscules, sans espaces superflus, alias résolus). */
export function normalizeUnit(unit) {
  if (unit == null) return '';
  const u = String(unit).trim().toLowerCase().replace(/\s+/g, ' ');
  return ALIASES[u] ?? u;
}

function familyOf(unit) {
  if (unit in MASS) return MASS;
  if (unit in VOLUME) return VOLUME;
  return null;
}

/**
 * Convertit une quantité d'une unité à une autre.
 * Renvoie null quand la conversion n'a pas de sens (ex. grammes → pièces, ou masse → volume).
 */
export function convertQuantity(quantity, fromUnit, toUnit) {
  const q = Number(quantity);
  if (!Number.isFinite(q)) return null;
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(toUnit);
  if (!from || !to) return null;
  if (from === to) return q;
  const family = familyOf(from);
  if (!family || family !== familyOf(to)) return null;
  return (q * family[from]) / family[to];
}

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

/**
 * Prix et calories à utiliser pour un ingrédient de recette.
 * Les valeurs saisies sur la recette priment ; à défaut, on prend celles du catalogue
 * d'ingrédients (`ri.ingredient`), ce qui garde le coût à jour quand un prix change.
 */
export function effectiveIngredient(ri) {
  const cat = ri.ingredient ?? {};
  const ownPrice = num(ri.packagePrice);
  const ownCalories = num(ri.calories);
  const pricing = ownPrice
    ? { packagePrice: ownPrice, packageQuantity: num(ri.packageQuantity), packageUnit: ri.packageUnit || ri.unit, priceSource: 'recipe' }
    : num(cat.basePrice)
      ? { packagePrice: num(cat.basePrice), packageQuantity: num(cat.baseQuantity), packageUnit: cat.baseUnit, priceSource: 'catalog' }
      : { packagePrice: null, packageQuantity: null, packageUnit: null, priceSource: null };
  const calories = ownCalories
    ? { calories: ownCalories, caloriesQuantity: num(ri.caloriesQuantity), caloriesUnit: ri.caloriesUnit || ri.unit }
    : num(cat.calories)
      ? { calories: num(cat.calories), caloriesQuantity: num(cat.caloriesQuantity), caloriesUnit: cat.caloriesUnit }
      : { calories: null, caloriesQuantity: null, caloriesUnit: null };
  return { quantity: num(ri.quantity), unit: ri.unit, ...pricing, ...calories };
}

/** Coût de la quantité utilisée, au prorata du paquet. null si le prix est inconnu ou les unités incompatibles. */
export function ingredientCost(ri) {
  const e = effectiveIngredient(ri);
  if (!e.packagePrice || !e.packageQuantity || !e.quantity) return null;
  const q = convertQuantity(e.quantity, e.unit, e.packageUnit);
  if (q === null) return null;
  return (q / e.packageQuantity) * e.packagePrice;
}

/** Calories de la quantité utilisée. null si inconnues ou unités incompatibles. */
export function ingredientCalories(ri) {
  const e = effectiveIngredient(ri);
  if (!e.calories || !e.caloriesQuantity || !e.quantity) return null;
  const q = convertQuantity(e.quantity, e.unit, e.caloriesUnit);
  if (q === null) return null;
  return (q / e.caloriesQuantity) * e.calories;
}

/** Coût total d'une recette (les ingrédients sans prix comptent pour 0). */
export function recipeCost(recipe) {
  return (recipe?.ingredients ?? []).reduce((sum, ri) => sum + (ingredientCost(ri) ?? 0), 0);
}

/** Calories totales d'une recette, arrondies. */
export function recipeCalories(recipe) {
  return Math.round((recipe?.ingredients ?? []).reduce((sum, ri) => sum + (ingredientCalories(ri) ?? 0), 0));
}

/** Prix des paquets à acheter (un paquet par ingrédient), pour le « coût au commerce ». */
export function recipePackagesCost(recipe) {
  return (recipe?.ingredients ?? []).reduce((sum, ri) => sum + (effectiveIngredient(ri).packagePrice ?? 0), 0);
}

/**
 * Recette mise à l'échelle d'un nombre de portions :
 * 6 portions d'une recette pour 4 = quantités × 1,5 (et donc coût et calories × 1,5).
 */
export function scaleRecipe(recipe, servings) {
  const base = recipe?.servings || 1;
  const factor = servings ? servings / base : 1;
  if (!recipe || factor === 1) return recipe;
  return {
    ...recipe,
    ingredients: (recipe.ingredients ?? []).map((ri) => ({ ...ri, quantity: Number(ri.quantity) * factor })),
  };
}
