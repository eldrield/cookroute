// Client HTTP unique de l'application.
// Par défaut, l'API est servie sur la même origine (/api) : sur Vercel, et en local via le proxy Vite.
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Appelle l'API, envoie le cookie de session et renvoie le JSON (ou lève une ApiError). */
export async function apiFetch(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    credentials: 'include',
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Réponse sans corps JSON
  }

  if (!response.ok) {
    const first = data?.details?.[0]?.msg;
    throw new ApiError(first || data?.error || `Erreur HTTP ${response.status}`, response.status, data?.details);
  }
  return data;
}
