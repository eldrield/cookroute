import { apiFetch } from '../lib/api';

/** Préférences du compte connecté (le serveur identifie l'utilisateur par sa session). */
export const userService = {
  getMe() {
    return apiFetch('/users/me');
  },

  updateMyPreferences(preferences) {
    return apiFetch('/users/me', { method: 'PUT', body: JSON.stringify(preferences) });
  },
};
