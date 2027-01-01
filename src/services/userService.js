import { apiFetch } from '../lib/api';

/** Préférences du compte connecté (le serveur identifie l'utilisateur par sa session). */
export const userService = {
  getMe() {
    return apiFetch('/users/me');
  },

  updateMyPreferences(preferences) {
    return apiFetch('/users/me', { method: 'PUT', body: JSON.stringify(preferences) });
  },

  /** Copie de toutes les données du compte (Loi 25 : accès et portabilité). */
  exportMyData() {
    return apiFetch('/users/me/export');
  },

  /** Supprime le compte et ses recettes, sa planification et ses listes. */
  deleteMyAccount() {
    return apiFetch('/users/me', { method: 'DELETE' });
  },
};
