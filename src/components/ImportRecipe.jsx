import { useState } from 'react';
import { apiFetch } from '../lib/api';

/**
 * Champ « Importer depuis un lien » : le serveur lit la page (données schema.org Recipe)
 * et renvoie un brouillon qui pré-remplit le formulaire. Rien n'est enregistré avant « Enregistrer ».
 */
const ImportRecipe = ({ onDraft }) => {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async () => {
    if (!url.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const { draft } = await apiFetch('/recipes/import', { method: 'POST', body: JSON.stringify({ url: url.trim() }) });
      onDraft(draft);
      setUrl('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 transition-colors">
      <h2 className="text-lg font-semibold text-light-gray-900 dark:text-white">🔗 Importer depuis un lien</h2>
      <p className="text-sm text-light-gray-600 dark:text-gray-300 mt-1">
        Collez l’adresse d’une recette (Ricardo, Marmiton, Allrecipes…). Le formulaire se remplit, vous vérifiez, puis vous enregistrez.
      </p>
      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <input
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="https://…"
          aria-label="Adresse de la recette"
          className="flex-1 min-w-0 rounded-md border border-light-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white px-3 py-2"
        />
        <button
          type="button"
          onClick={submit}
          disabled={busy || !url.trim()}
          className="rounded-md bg-light-blue-600 text-white px-4 py-2 font-medium disabled:opacity-50"
        >
          {busy ? 'Lecture…' : 'Importer'}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-700 dark:text-red-400">{error}</p>}
    </div>
  );
};

export default ImportRecipe;
