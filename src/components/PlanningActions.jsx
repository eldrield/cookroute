import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { shoppingService, dateOfDay } from '../services/planningService';
import { pantryService } from '../services/pantryService';
import ShoppingItems from './ShoppingItems';

const DEFAULT_MEALS = [
  { key: 'matin', label: 'Matin' },
  { key: 'midi', label: 'Midi' },
  { key: 'soir', label: 'Soir' },
];

/**
 * Actions sous le planning : liste de courses, coût total de la semaine, export CSV.
 * `days` : [{ key, label }] · `weeklyPlan` : { lundi: { matin: { recipeId, name, servings } | null, … }, … }
 * `getRecipeDetails(repas)` : { cost, time, calories } selon les portions prévues
 */
const PlanningActions = ({ days, meals = DEFAULT_MEALS, weeklyPlan, mondayISO, getRecipeDetails }) => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { formatPrice } = useI18n();

  const [panel, setPanel] = useState(null); // 'shopping' | 'cost' | null
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [shareUrl, setShareUrl] = useState(null);
  const [shareNote, setShareNote] = useState(null);

  // Tous les repas planifiés de la semaine, à plat
  const plannedMeals = days.flatMap(({ key, label }) =>
    meals.filter((m) => weeklyPlan[key]?.[m.key]).map((m) => {
      const slot = weeklyPlan[key][m.key];
      const details = getRecipeDetails(slot) ?? { cost: 0, calories: 0, time: 0 };
      return { dayKey: key, dayLabel: label, meal: m.label, recipe: slot.name, servings: slot.servings, ...details, cost: Number(details.cost) };
    }),
  );
  const hasMeals = plannedMeals.length > 0;

  const totals = plannedMeals.reduce(
    (acc, m) => ({ cost: acc.cost + m.cost, calories: acc.calories + m.calories }),
    { cost: 0, calories: 0 },
  );

  const toggle = (name) => setPanel((current) => (current === name ? null : name));

  const generateShoppingList = async () => {
    if (!isAuthenticated) {
      navigate('/connexion');
      return;
    }
    setPanel('shopping');
    setLoading(true);
    setError(null);
    try {
      const generated = await shoppingService.generateForWeek(mondayISO);
      setList(generated);
      setShareUrl(generated.shareToken ? `${window.location.origin}/liste/${generated.shareToken}` : null);
    } catch (err) {
      setError(err.message);
      setList(null);
    } finally {
      setLoading(false);
    }
  };

  const togglePurchased = async (item) => {
    const next = !item.isPurchased;
    // Mise à jour optimiste : la case se coche tout de suite, on annule si le serveur refuse
    setList((l) => ({ ...l, items: l.items.map((i) => (i.id === item.id ? { ...i, isPurchased: next } : i)) }));
    try {
      await shoppingService.setPurchased(list.id, item.id, next);
    } catch {
      setList((l) => ({ ...l, items: l.items.map((i) => (i.id === item.id ? { ...i, isPurchased: !next } : i)) }));
    }
  };

  // « J'en ai toujours » : l'ingrédient va au garde-manger et la liste est refaite sans lui
  const alreadyHave = async (item) => {
    try {
      await pantryService.set(item.ingredientId);
      setList(await shoppingService.generateForWeek(mondayISO));
    } catch (err) {
      setError(err.message);
    }
  };

  // Partager : la feuille de partage de l'iPhone (Messages, etc.), sinon le lien est copié
  const share = async () => {
    setShareNote(null);
    try {
      const url = shareUrl ?? (await shoppingService.share(list.id));
      setShareUrl(url);
      if (navigator.share) {
        await navigator.share({ title: list.name, text: 'Notre liste de courses CookRoute', url }).catch(() => {});
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setShareNote('Lien copié.');
      }
    } catch (err) {
      setShareNote(err.message);
    }
  };

  const stopSharing = async () => {
    try {
      await shoppingService.unshare(list.id);
      setShareUrl(null);
      setShareNote('Partage arrêté : l’ancien lien ne marche plus.');
    } catch (err) {
      setShareNote(err.message);
    }
  };

  const exportCsv = () => {
    const cell = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [
      ['Jour', 'Date', 'Repas', 'Recette', 'Portions', 'Coût estimé', 'Calories', 'Temps (min)'],
      ...plannedMeals.map((m) => [
        m.dayLabel,
        dateOfDay(mondayISO, m.dayKey),
        m.meal,
        m.recipe,
        m.servings,
        m.cost.toFixed(2).replace('.', ','),
        m.calories,
        m.time,
      ]),
      [],
      ['Total', '', '', '', '', totals.cost.toFixed(2).replace('.', ','), totals.calories, ''],
    ];
    // Point-virgule + BOM UTF-8 : s'ouvre correctement dans Excel en français
    const csv = '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `planning-cookroute-${mondayISO}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const buttonBase =
    'flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white dark:bg-gray-600 border rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50';

  const items = list?.items ?? [];
  const purchased = items.filter((i) => i.isPurchased).length;
  const listTotal = items.reduce((sum, i) => sum + (i.estimatedPrice ?? 0), 0);

  return (
    <div className="bg-light-gray-50 dark:bg-gray-700 px-6 py-4 border-t border-light-gray-200 dark:border-gray-600">
      <div className="flex flex-wrap gap-3 justify-center sm:justify-start">
        <button
          type="button"
          onClick={generateShoppingList}
          disabled={!hasMeals || loading}
          className={`${buttonBase} text-light-blue-600 dark:text-light-blue-400 border-light-blue-200 dark:border-light-blue-500 hover:bg-light-blue-50 dark:hover:bg-gray-500`}
        >
          📋 {loading ? 'Génération…' : 'Générer liste de courses'}
        </button>
        <button
          type="button"
          onClick={() => toggle('cost')}
          disabled={!hasMeals}
          aria-expanded={panel === 'cost'}
          className={`${buttonBase} text-green-600 dark:text-green-400 border-green-200 dark:border-green-500 hover:bg-green-50 dark:hover:bg-gray-500`}
        >
          💰 Calculer coût total
        </button>
        <button
          type="button"
          onClick={exportCsv}
          disabled={!hasMeals}
          className={`${buttonBase} text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-500 hover:bg-purple-50 dark:hover:bg-gray-500`}
        >
          📤 Exporter planning
        </button>
      </div>

      {!hasMeals && (
        <p className="mt-3 text-sm text-light-gray-500 dark:text-gray-400">
          Planifiez au moins un repas cette semaine pour utiliser ces actions.
        </p>
      )}

      {panel === 'cost' && hasMeals && (
        <div className="mt-4 rounded-lg border border-green-200 dark:border-gray-600 bg-white dark:bg-gray-800 p-4">
          <h3 className="font-semibold text-light-gray-900 dark:text-white mb-3">Coût de la semaine</h3>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div>
              <dt className="text-light-gray-500 dark:text-gray-400">Coût total</dt>
              <dd className="text-lg font-semibold text-green-600 dark:text-green-400">{formatPrice(totals.cost)}</dd>
            </div>
            <div>
              <dt className="text-light-gray-500 dark:text-gray-400">Repas planifiés</dt>
              <dd className="text-lg font-semibold text-light-gray-900 dark:text-white">{plannedMeals.length}</dd>
            </div>
            <div>
              <dt className="text-light-gray-500 dark:text-gray-400">Coût moyen par repas</dt>
              <dd className="text-lg font-semibold text-light-gray-900 dark:text-white">{formatPrice(totals.cost / plannedMeals.length)}</dd>
            </div>
            <div>
              <dt className="text-light-gray-500 dark:text-gray-400">Calories</dt>
              <dd className="text-lg font-semibold text-orange-600 dark:text-orange-400">{totals.calories.toLocaleString('fr-CA')} kcal</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-light-gray-500 dark:text-gray-400">
            Coût selon les portions prévues à chaque repas, au prorata du prix des paquets d'ingrédients.
          </p>
        </div>
      )}

      {panel === 'shopping' && (
        <div className="mt-4 rounded-lg border border-light-blue-200 dark:border-gray-600 bg-white dark:bg-gray-800 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <h3 className="font-semibold text-light-gray-900 dark:text-white">Liste de courses de la semaine</h3>
            {items.length > 0 && (
              <span className="text-sm text-light-gray-500 dark:text-gray-400">
                {purchased}/{items.length} articles · environ {formatPrice(listTotal)}
              </span>
            )}
          </div>

          {loading && <p className="text-sm text-light-gray-500">Génération de la liste…</p>}
          {error && <p className="text-sm text-red-600">Impossible de générer la liste : {error}</p>}

          {!loading && !error && items.length > 0 && (
            <ShoppingItems
              items={items}
              onToggle={togglePurchased}
              extra={(item) => (
                <button
                  type="button"
                  onClick={() => alreadyHave(item)}
                  title="J'en ai toujours : l'ajouter au garde-manger"
                  className="text-xs text-light-gray-500 dark:text-gray-400 px-2 py-1 rounded hover:bg-light-gray-100 dark:hover:bg-gray-700"
                >
                  🏠 J'en ai
                </button>
              )}
            />
          )}

          {!loading && !error && list && (
            <div className="mt-4 pt-3 border-t border-light-gray-100 dark:border-gray-700 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={share}
                  className="rounded-md bg-light-blue-600 text-white px-3 py-1.5 font-medium hover:bg-light-blue-700"
                >
                  🔗 Partager la liste
                </button>
                {shareUrl && (
                  <button type="button" onClick={stopSharing} className="text-red-600 dark:text-red-400 px-2 py-1.5">
                    Arrêter le partage
                  </button>
                )}
              </div>
              {shareUrl && (
                <p className="mt-2 text-xs text-light-gray-500 dark:text-gray-400 break-all">
                  Qui a ce lien voit la liste et coche les articles, sans compte : {shareUrl}
                </p>
              )}
              {shareNote && <p className="mt-1 text-xs text-light-gray-600 dark:text-gray-300">{shareNote}</p>}
            </div>
          )}

          {!loading && !error && list?.fromPantry?.length > 0 && (
            <p className="mt-3 text-xs text-light-gray-500 dark:text-gray-400">
              Déjà au{' '}
              <Link to="/garde-manger" className="underline">
                garde-manger
              </Link>{' '}
              : {list.fromPantry.map((c) => (c.always ? c.name : `${c.name} (${Number(c.quantity).toLocaleString('fr-CA')} ${c.unit})`)).join(', ')}.
            </p>
          )}
          {!loading && !error && list && items.length === 0 && (
            <p className="text-sm text-light-gray-500 dark:text-gray-400">Vous avez déjà tout ce qu'il faut cette semaine.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default PlanningActions;
