import { apiFetch } from '../lib/api';

export const DAY_KEYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const MEAL_TYPES = { matin: 'MATIN', midi: 'MIDI', soir: 'SOIR' };

/** Date locale au format AAAA-MM-JJ (sans décalage de fuseau horaire). */
export const toISODate = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Lundi de la semaine qui contient `date`. */
export const mondayOf = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};

/** Date (AAAA-MM-JJ) d'un jour de la semaine à partir du lundi. */
export const dateOfDay = (mondayISO, dayKey) => {
  const d = new Date(`${mondayISO}T12:00:00`);
  d.setDate(d.getDate() + DAY_KEYS.indexOf(dayKey));
  return toISODate(d);
};

export const emptyWeek = () => Object.fromEntries(DAY_KEYS.map((k) => [k, { matin: null, midi: null, soir: null }]));

export const planningService = {
  /**
   * Planning de la semaine : { lundi: { matin: { recipeId, name, servings, recipeServings } | null, … }, … }.
   * `servings` : portions prévues pour ce repas (par défaut celles de la recette).
   */
  async getWeek(mondayISO) {
    const data = await apiFetch(`/planning?week=${mondayISO}`);
    const week = emptyWeek();
    data.weekDates.forEach((date, i) => {
      const slots = data.planning[date];
      for (const [mealKey, mealType] of Object.entries(MEAL_TYPES)) {
        const meal = slots?.[mealType];
        week[DAY_KEYS[i]][mealKey] = meal?.recipe
          ? {
              recipeId: meal.recipe.id,
              name: meal.recipe.name,
              recipeServings: meal.recipe.servings || 1,
              servings: meal.servings ?? meal.recipe.servings ?? 1,
            }
          : null;
      }
    });
    return week;
  },

  /** Planifie une recette. `servings` absent : on garde les portions déjà choisies pour ce repas. */
  setMeal(dateISO, mealKey, recipeId, servings) {
    return apiFetch(`/planning/${dateISO}/${MEAL_TYPES[mealKey]}`, {
      method: 'PUT',
      body: JSON.stringify(servings === undefined ? { recipeId } : { recipeId, servings }),
    });
  },

  removeMeal(dateISO, mealKey) {
    return apiFetch(`/planning/${dateISO}/${MEAL_TYPES[mealKey]}`, { method: 'DELETE' });
  },
};

/** Recopie les repas de la semaine `fromMonday` dans la semaine `toMonday`. Renvoie { copied, skipped }. */
planningService.copyWeek = (fromMonday, toMonday, replace = false) =>
  apiFetch('/planning/copy', { method: 'POST', body: JSON.stringify({ from: fromMonday, to: toMonday, replace }) });

export const shoppingService = {
  /** Génère (ou régénère) la liste de courses de la semaine à partir du planning. */
  async generateForWeek(mondayISO) {
    const data = await apiFetch('/shopping/from-planning', {
      method: 'POST',
      body: JSON.stringify({ week: mondayISO }),
    });
    // fromPantry : ce qui a été retiré de la liste parce qu'il est déjà au garde-manger
    return { ...data.list, fromPantry: data.fromPantry ?? [] };
  },

  setPurchased(listId, itemId, isPurchased) {
    return apiFetch(`/shopping/${listId}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPurchased }),
    });
  },

  /** Crée (ou renvoie) le lien de partage de la liste. */
  async share(listId) {
    const { token } = await apiFetch(`/shopping/${listId}/share`, { method: 'POST' });
    return `${window.location.origin}/liste/${token}`;
  },

  unshare(listId) {
    return apiFetch(`/shopping/${listId}/share`, { method: 'DELETE' });
  },
};

/** Liste ouverte par lien de partage, sans compte. */
export const sharedListService = {
  async get(token) {
    return (await apiFetch(`/shared/${token}`)).list;
  },

  setPurchased(token, itemId, isPurchased) {
    return apiFetch(`/shared/${token}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPurchased }),
    });
  },
};
