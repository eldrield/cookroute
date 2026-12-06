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

export const emptyWeek = () => Object.fromEntries(DAY_KEYS.map((k) => [k, { matin: '', midi: '', soir: '' }]));

export const planningService = {
  /** Planning de la semaine, sous la forme { lundi: { matin: 'Nom de recette', … }, … }. */
  async getWeek(mondayISO) {
    const data = await apiFetch(`/planning?week=${mondayISO}`);
    const week = emptyWeek();
    data.weekDates.forEach((date, i) => {
      const slots = data.planning[date];
      for (const [mealKey, mealType] of Object.entries(MEAL_TYPES)) {
        week[DAY_KEYS[i]][mealKey] = slots?.[mealType]?.recipe?.name ?? '';
      }
    });
    return week;
  },

  setMeal(dateISO, mealKey, recipeId) {
    return apiFetch(`/planning/${dateISO}/${MEAL_TYPES[mealKey]}`, {
      method: 'PUT',
      body: JSON.stringify({ recipeId }),
    });
  },

  removeMeal(dateISO, mealKey) {
    return apiFetch(`/planning/${dateISO}/${MEAL_TYPES[mealKey]}`, { method: 'DELETE' });
  },
};

export const shoppingService = {
  /** Génère (ou régénère) la liste de courses de la semaine à partir du planning. */
  async generateForWeek(mondayISO) {
    const data = await apiFetch('/shopping/from-planning', {
      method: 'POST',
      body: JSON.stringify({ week: mondayISO }),
    });
    return data.list;
  },

  setPurchased(listId, itemId, isPurchased) {
    return apiFetch(`/shopping/${listId}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPurchased }),
    });
  },
};
