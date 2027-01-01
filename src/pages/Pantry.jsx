import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import IngredientModal from '../components/IngredientModal';
import { pantryService } from '../services/pantryService';

const UNITS = ['g', 'kg', 'ml', 'l', 'pièce', 'tasse', 'cuillère à soupe', 'cuillère à café'];

/** Une ligne du garde-manger : « toujours » ou une quantité modifiable. */
const PantryRow = ({ item, onSave, onRemove }) => {
  const [mode, setMode] = useState(item.quantity == null ? 'toujours' : 'quantite');
  const [quantity, setQuantity] = useState(item.quantity ?? '');
  const [unit, setUnit] = useState(item.unit ?? 'g');
  const [saving, setSaving] = useState(false);

  const changed =
    (mode === 'toujours') !== (item.quantity == null) ||
    (mode === 'quantite' && (Number(quantity) !== item.quantity || unit !== item.unit));
  const valid = mode === 'toujours' || Number(quantity) > 0;

  const save = async () => {
    setSaving(true);
    await onSave(item.ingredientId, mode === 'toujours' ? null : Number(quantity), unit);
    setSaving(false);
  };

  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-light-gray-900 dark:text-white">{item.ingredient.name}</span>
        <button
          type="button"
          onClick={() => onRemove(item.ingredientId)}
          className="text-sm text-red-600 dark:text-red-400 px-2 py-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20"
        >
          Retirer
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          aria-label={`Disponibilité de ${item.ingredient.name}`}
          className="rounded-md border border-light-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white px-2 py-1.5"
        >
          <option value="toujours">J'en ai toujours</option>
          <option value="quantite">Il m'en reste…</option>
        </select>
        {mode === 'quantite' && (
          <>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              aria-label="Quantité"
              className="w-24 rounded-md border border-light-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white px-2 py-1.5"
            />
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              aria-label="Unité"
              className="rounded-md border border-light-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white px-2 py-1.5"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </>
        )}
        {changed && (
          <button
            type="button"
            disabled={!valid || saving}
            onClick={save}
            className="rounded-md bg-light-blue-600 text-white px-3 py-1.5 disabled:opacity-50"
          >
            {saving ? '…' : 'Enregistrer'}
          </button>
        )}
      </div>
    </li>
  );
};

const Pantry = () => {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    pantryService.list().then(setItems).catch((err) => setError(err.message));
  }, [isAuthenticated]);

  if (!authLoading && !isAuthenticated) return <Navigate to="/connexion" replace />;

  const upsert = (item) =>
    setItems((list) => {
      const others = (list ?? []).filter((i) => i.ingredientId !== item.ingredientId);
      return [...others, item].sort((a, b) => a.ingredient.name.localeCompare(b.ingredient.name, 'fr'));
    });

  const add = async (ingredient) => {
    setShowModal(false);
    try {
      upsert(await pantryService.set(ingredient.id));
    } catch (err) {
      setError(err.message);
    }
  };

  const save = async (ingredientId, quantity, unit) => {
    try {
      upsert(await pantryService.set(ingredientId, quantity, unit));
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (ingredientId) => {
    const before = items;
    setItems((list) => list.filter((i) => i.ingredientId !== ingredientId));
    try {
      await pantryService.remove(ingredientId);
    } catch (err) {
      setItems(before);
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-4 sm:py-8 transition-colors">
      <div className="max-w-2xl mx-auto px-4">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-4 sm:p-6 mb-4">
          <h1 className="text-2xl font-bold text-light-gray-900 dark:text-white">Garde-manger</h1>
          <p className="mt-1 text-sm text-light-gray-600 dark:text-gray-300">
            Ce que vous avez déjà chez vous est retiré de la{' '}
            <Link to="/planification" className="text-light-blue-600 dark:text-light-blue-400 underline">
              liste de courses
            </Link>
            . « J'en ai toujours » pour le sel ou l'huile, une quantité pour ce qui se termine.
          </p>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="mt-4 w-full sm:w-auto bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700"
          >
            + Ajouter un ingrédient
          </button>
        </div>

        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm px-4 sm:px-6">
          {items === null && !error && <p className="py-6 text-sm text-light-gray-500">Chargement…</p>}
          {items?.length === 0 && (
            <p className="py-6 text-sm italic text-light-gray-500 dark:text-gray-400">
              Votre garde-manger est vide. Ajoutez ce que vous avez toujours sous la main.
            </p>
          )}
          {items?.length > 0 && (
            <ul className="divide-y divide-light-gray-100 dark:divide-gray-700">
              {items.map((item) => (
                <PantryRow key={`${item.ingredientId}-${item.quantity}-${item.unit}`} item={item} onSave={save} onRemove={remove} />
              ))}
            </ul>
          )}
        </div>
      </div>

      <IngredientModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSelectIngredient={add}
        selectedIngredients={(items ?? []).map((i) => ({ ingredientId: i.ingredientId }))}
      />
    </div>
  );
};

export default Pantry;
