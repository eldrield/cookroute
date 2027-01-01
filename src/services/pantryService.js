import { apiFetch } from '../lib/api';

// Garde-manger : ce que j'ai déjà chez moi, retiré de mes listes de courses.
export const pantryService = {
  async list() {
    return (await apiFetch('/pantry')).items;
  },

  /** Sans quantité : « j'en ai toujours ». Avec quantité : elle est déduite des listes. */
  async set(ingredientId, quantity = null, unit = null) {
    const data = await apiFetch(`/pantry/${ingredientId}`, {
      method: 'PUT',
      body: JSON.stringify(quantity ? { quantity, unit } : {}),
    });
    return data.item;
  },

  remove(ingredientId) {
    return apiFetch(`/pantry/${ingredientId}`, { method: 'DELETE' });
  },
};
