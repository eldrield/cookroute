import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useI18n } from '../context/I18nContext';
import ShoppingItems from '../components/ShoppingItems';
import { sharedListService } from '../services/planningService';

const REFRESH_MS = 10000;

/** Liste de courses ouverte par un lien de partage : lecture et cases à cocher, sans compte. */
const SharedList = () => {
  const { token } = useParams();
  const { formatPrice } = useI18n();
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const pending = useRef(0); // cases en cours d'envoi : on ne rafraîchit pas par-dessus

  const refresh = useCallback(async () => {
    if (pending.current > 0) return;
    try {
      setList(await sharedListService.get(token));
      setError(null);
    } catch (err) {
      setError(err.status === 404 || err.status === 400 ? 'Ce lien ne fonctionne plus. Demandez-en un nouveau.' : err.message);
    }
  }, [token]);

  // Les deux personnes voient les cases de l'autre : rafraîchi toutes les 10 secondes et au retour sur la page
  useEffect(() => {
    refresh();
    const timer = setInterval(() => document.visibilityState === 'visible' && refresh(), REFRESH_MS);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  const toggle = async (item) => {
    const next = !item.isPurchased;
    const set = (value) => setList((l) => ({ ...l, items: l.items.map((i) => (i.id === item.id ? { ...i, isPurchased: value } : i)) }));
    set(next);
    pending.current += 1;
    try {
      await sharedListService.setPurchased(token, item.id, next);
    } catch {
      set(!next);
    } finally {
      pending.current -= 1;
    }
  };

  const items = list?.items ?? [];
  const done = items.filter((i) => i.isPurchased).length;
  const total = items.reduce((sum, i) => sum + (i.estimatedPrice ?? 0), 0);

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-4 sm:py-8">
      <div className="max-w-xl mx-auto px-4">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-4 sm:p-6">
          {error && <p className="text-red-600">{error}</p>}
          {!list && !error && <p className="text-light-gray-500">Chargement…</p>}
          {list && (
            <>
              <h1 className="text-xl font-bold text-light-gray-900 dark:text-white">{list.name}</h1>
              <p className="mt-1 mb-4 text-sm text-light-gray-500 dark:text-gray-400">
                {done}/{items.length} articles · environ {formatPrice(total)} · se met à jour tout seul
              </p>
              {items.length === 0 ? (
                <p className="italic text-light-gray-500">La liste est vide.</p>
              ) : (
                <ShoppingItems items={items} onToggle={toggle} large />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default SharedList;
