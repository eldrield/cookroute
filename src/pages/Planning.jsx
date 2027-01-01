import { useState, useEffect } from 'react';
import { recipeCost, recipeCalories, scaleRecipe } from '../../shared/recipeMath.js';
import { Link, useSearchParams } from 'react-router-dom';
import { useRecipes } from '../context/RecipeContext';
import { useI18n } from '../context/I18nContext';
import { useUserSync } from '../hooks/useUserSync';
import WeekCalendar from '../components/WeekCalendar';
import CopyWeek from '../components/CopyWeek';
import PlanningActions from '../components/PlanningActions';
import { useAuth } from '../context/AuthContext';
import { planningService, emptyWeek, mondayOf, toISODate, dateOfDay } from '../services/planningService';

const Planning = () => {
  const { recipes, savedRecipes } = useRecipes();
  const { t, formatPrice } = useI18n();
  
  // Synchroniser avec les préférences utilisateur
  useUserSync();
  
  // ?week=AAAA-MM-JJ : revenir sur la semaine où l'on vient de choisir une recette
  const [searchParams] = useSearchParams();
  const weekParam = searchParams.get('week');
  const [selectedWeek, setSelectedWeek] = useState(() =>
    /^\d{4}-\d{2}-\d{2}$/.test(weekParam ?? '') ? new Date(`${weekParam}T12:00:00`) : new Date(),
  );
  const [showWeekPicker, setShowWeekPicker] = useState(false);
  const { isAuthenticated } = useAuth();
  const [weeklyPlan, setWeeklyPlan] = useState(emptyWeek);
  const [planError, setPlanError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const mondayISO = toISODate(mondayOf(selectedWeek));

  const days = [
    { key: 'lundi', label: t('days.monday') || 'Lundi' },
    { key: 'mardi', label: t('days.tuesday') || 'Mardi' },
    { key: 'mercredi', label: t('days.wednesday') || 'Mercredi' },
    { key: 'jeudi', label: t('days.thursday') || 'Jeudi' },
    { key: 'vendredi', label: t('days.friday') || 'Vendredi' },
    { key: 'samedi', label: t('days.saturday') || 'Samedi' },
    { key: 'dimanche', label: t('days.sunday') || 'Dimanche' }
  ];

  // Le planning est enregistré sur le compte : on charge la semaine affichée
  useEffect(() => {
    if (!isAuthenticated) {
      setWeeklyPlan(emptyWeek());
      return;
    }
    let cancelled = false;
    setPlanError(null);
    planningService
      .getWeek(mondayISO)
      .then((week) => !cancelled && setWeeklyPlan(week))
      .catch((err) => !cancelled && setPlanError(err.message));
    return () => {
      cancelled = true;
    };
  }, [mondayISO, isAuthenticated, reloadKey]);

  // Calculer le début et la fin de la semaine sélectionnée
  const getWeekBounds = (date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Ajuster pour que lundi soit le premier jour
    const monday = new Date(d.setDate(diff));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return { monday, sunday };
  };

  const { monday, sunday } = getWeekBounds(selectedWeek);

  const formatDate = (date) => {
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  };

  const MEALS = [
    { key: 'matin', label: t('planning.breakfast') || 'Matin', icon: '🌅', color: 'orange' },
    { key: 'midi', label: t('planning.lunch') || 'Midi', icon: '☀️', color: 'yellow' },
    { key: 'soir', label: t('planning.dinner') || 'Soir', icon: '🌙', color: 'purple' },
  ];
  const chip = {
    orange: 'bg-orange-50 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300',
    yellow: 'bg-yellow-50 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300',
    purple: 'bg-purple-50 dark:bg-purple-900/30 text-purple-800 dark:text-purple-300',
  };
  const selectUrl = (dayKey, mealKey) => `/selectionner-recette?week=${mondayISO}&day=${dayKey}&meal=${mealKey}`;

  // Détails d'un repas planifié, selon les portions prévues : { cost, time, calories }
  const getRecipeDetails = (slot) => {
    if (!slot) return null;
    const recipe = recipes.find((r) => r.id === slot.recipeId) ?? savedRecipes.find((r) => r.id === slot.recipeId);
    if (!recipe) return { cost: 0, time: 0, calories: 0 };
    const scaled = scaleRecipe(recipe, slot.servings);
    return {
      cost: recipeCost(scaled),
      time: (recipe.prepTime || 0) + (recipe.cookTime || 0),
      calories: recipeCalories(scaled),
    };
  };

  // Totaux d'une journée
  const getDayTotals = (dayMeals) =>
    MEALS.map((m) => getRecipeDetails(dayMeals[m.key])).filter(Boolean).reduce(
      (acc, d) => ({ cost: acc.cost + d.cost, calories: acc.calories + d.calories }),
      { cost: 0, calories: 0 },
    );

  // Changer les portions d'un repas (affiché tout de suite, annulé si le serveur refuse)
  const changeServings = async (dayKey, mealKey, servings) => {
    const slot = weeklyPlan[dayKey][mealKey];
    if (!slot || servings < 1 || servings > 50) return;
    const setSlot = (value) =>
      setWeeklyPlan((w) => ({ ...w, [dayKey]: { ...w[dayKey], [mealKey]: value } }));
    setSlot({ ...slot, servings });
    try {
      await planningService.setMeal(dateOfDay(mondayISO, dayKey), mealKey, slot.recipeId, servings);
    } catch (err) {
      setSlot(slot);
      setPlanError(err.message);
    }
  };

  // Retirer un repas du planning
  const removeMeal = async (dayKey, mealKey) => {
    const slot = weeklyPlan[dayKey][mealKey];
    setWeeklyPlan((w) => ({ ...w, [dayKey]: { ...w[dayKey], [mealKey]: null } }));
    try {
      await planningService.removeMeal(dateOfDay(mondayISO, dayKey), mealKey);
    } catch (err) {
      setWeeklyPlan((w) => ({ ...w, [dayKey]: { ...w[dayKey], [mealKey]: slot } }));
      setPlanError(err.message);
    }
  };

  const ServingsStepper = ({ dayKey, mealKey, slot }) => (
    <div className="inline-flex items-center rounded-md border border-light-gray-300 dark:border-gray-500 text-sm">
      <button
        type="button"
        aria-label="Une portion de moins"
        disabled={slot.servings <= 1}
        onClick={() => changeServings(dayKey, mealKey, slot.servings - 1)}
        className="px-2.5 py-1 disabled:opacity-40"
      >
        −
      </button>
      <span className="px-1 min-w-[5.5rem] text-center">
        {slot.servings} portion{slot.servings > 1 ? 's' : ''}
      </span>
      <button
        type="button"
        aria-label="Une portion de plus"
        disabled={slot.servings >= 50}
        onClick={() => changeServings(dayKey, mealKey, slot.servings + 1)}
        className="px-2.5 py-1 disabled:opacity-40"
      >
        +
      </button>
    </div>
  );

  const navigateWeek = (direction) => {
    const newDate = new Date(selectedWeek);
    newDate.setDate(newDate.getDate() + (direction * 7));
    setSelectedWeek(newDate);
  };

  // Fermer le calendrier quand on clique à l'extérieur
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showWeekPicker && !event.target.closest('.week-calendar-container')) {
        setShowWeekPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showWeekPicker]);

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-4 sm:py-8 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Système de navigation de semaine */}
        {!isAuthenticated && (
          <div className="mb-6 rounded-lg border border-light-blue-200 bg-light-blue-50 p-4 text-sm text-light-blue-900 dark:border-gray-700 dark:bg-gray-800 dark:text-light-blue-200">
            Le planning est enregistré sur votre compte.{' '}
            <Link to="/connexion" className="font-semibold underline">Connectez-vous</Link> ou utilisez le compte de démo pour planifier vos repas.
          </div>
        )}
        {planError && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            Impossible de charger le planning : {planError}
          </div>
        )}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-4 sm:p-6 mb-6 transition-colors">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            {/* Navigation semaine */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigateWeek(-1)}
                className="p-2 text-light-gray-600 hover:text-light-blue-600 hover:bg-light-blue-50 rounded-md transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              
              <div className="text-center">
                <h2 className="text-lg font-semibold text-light-gray-900 dark:text-white">
                  {t('planning.weekOf') || 'Semaine du'} {formatDate(monday)} {t('planning.to') || 'au'} {formatDate(sunday)}
                </h2>
                <button
                  onClick={() => setShowWeekPicker(!showWeekPicker)}
                  className="text-sm text-light-blue-600 dark:text-light-blue-400 hover:text-light-blue-700 dark:hover:text-light-blue-300 flex items-center gap-1 mt-1"
                >
                  📅 {t('planning.chooseWeek') || 'Choisir une semaine'}
                </button>
              </div>
              
              <button
                onClick={() => navigateWeek(1)}
                className="p-2 text-light-gray-600 hover:text-light-blue-600 hover:bg-light-blue-50 rounded-md transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

          </div>

          {isAuthenticated && <CopyWeek mondayISO={mondayISO} onCopied={() => setReloadKey((k) => k + 1)} />}

          {/* Calendrier de sélection de semaine */}
          {showWeekPicker && (
            <div className="mt-4 flex justify-center week-calendar-container">
              <WeekCalendar
                selectedWeek={selectedWeek}
                onWeekSelect={setSelectedWeek}
                onClose={() => setShowWeekPicker(false)}
              />
            </div>
          )}
        </div>

        {/* Header interne de la page */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 transition-colors">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-3xl font-bold text-light-gray-900 dark:text-white">
                {t('planning.title') || 'Planification des repas'}
              </h1>
              <p className="text-light-gray-600 dark:text-gray-300 mt-2">
                {t('planning.description') || 'Organisez vos repas de la semaine en sélectionnant vos recettes'}
              </p>
            </div>
          </div>
        </div>

        {/* Semaine sur téléphone : un jour sous l'autre */}
        <div className="md:hidden space-y-3">
          {days.map(({ key, label }) => (
            <div key={key} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-4 transition-colors">
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="font-semibold text-light-gray-900 dark:text-white">{label}</h3>
                <span className="text-xs text-light-gray-500 dark:text-gray-400">
                  {new Date(`${dateOfDay(mondayISO, key)}T12:00:00`).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' })}
                </span>
              </div>
              <div className="divide-y divide-light-gray-100 dark:divide-gray-700">
                {MEALS.map((m) => {
                  const slot = weeklyPlan[key]?.[m.key];
                  return (
                    <div key={m.key} className="flex items-center gap-3 py-2">
                      <span className="w-16 shrink-0 text-xs font-medium text-light-gray-500 dark:text-gray-400">
                        {m.icon} {m.label}
                      </span>
                      {slot ? (
                        <Link to={selectUrl(key, m.key)} className={`flex-1 min-w-0 truncate rounded px-2 py-1.5 text-sm font-medium ${chip[m.color]}`}>
                          {slot.name}
                          <span className="ml-1 text-xs opacity-75">· {slot.servings} p.</span>
                        </Link>
                      ) : (
                        <Link to={selectUrl(key, m.key)} className="flex-1 py-1.5 text-sm italic text-light-gray-400 dark:text-gray-500">
                          + {t('common.add') || 'Ajouter'}
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Semaine sur ordinateur : une colonne par jour */}
        <div className="hidden md:block bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-hidden transition-colors">
          <div className="overflow-x-auto">
            <table className="min-w-full table-fixed">
              <thead className="bg-light-gray-50 dark:bg-gray-700">
                <tr>
                  {days.map(({ key, label }) => (
                    <th key={key} className="px-4 py-3 text-center text-xs font-medium text-light-gray-500 dark:text-gray-300 uppercase tracking-wider border-r border-light-gray-200 dark:border-gray-600 last:border-r-0">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="divide-x divide-light-gray-200 dark:divide-gray-600">
                  {days.map(({ key }) => (
                    <td key={key} className="px-2 py-4 text-center align-top">
                      <div className="space-y-3">
                        {MEALS.map((m, i) => {
                          const slot = weeklyPlan[key]?.[m.key];
                          return (
                            <div key={m.key} className={i < MEALS.length - 1 ? 'border-b border-light-gray-200 dark:border-gray-600 pb-2' : 'pb-2'}>
                              <div className="text-xs font-medium text-light-gray-500 dark:text-gray-400 mb-1">
                                {m.icon} {m.label}
                              </div>
                              <div className="min-h-[30px] flex items-center justify-center">
                                {slot ? (
                                  <Link to={selectUrl(key, m.key)} className={`${chip[m.color]} px-2 py-1 rounded text-xs font-medium hover:opacity-80 transition-opacity`}>
                                    {slot.name}
                                    <span className="block opacity-70">{slot.servings} portion{slot.servings > 1 ? 's' : ''}</span>
                                  </Link>
                                ) : (
                                  <Link to={selectUrl(key, m.key)} className="text-light-gray-400 dark:text-gray-500 text-xs italic hover:text-light-gray-600 dark:hover:text-gray-300 transition-colors">
                                    + {t('common.add') || 'Ajouter'}
                                  </Link>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Résumé et actions */}
        <div className="mt-8 bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-hidden transition-colors">
          <div className="p-4 sm:p-6">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-6">
              {t('planning.weekSummary') || 'Résumé de la semaine'}
            </h2>

            <div className="grid gap-4">
              {days.map(({ key, label }) => {
                const dayMeals = weeklyPlan[key];
                if (!MEALS.some((m) => dayMeals[m.key])) return null;
                const dayTotals = getDayTotals(dayMeals);

                return (
                  <div key={key} className="border border-light-gray-200 dark:border-gray-600 rounded-lg p-4 bg-light-gray-50 dark:bg-gray-700">
                    <h3 className="font-semibold text-light-gray-900 dark:text-white mb-3 text-lg">{label}</h3>

                    <div className="grid md:grid-cols-3 gap-4">
                      {MEALS.map((m) => {
                        const slot = dayMeals[m.key];
                        const details = getRecipeDetails(slot);
                        return (
                          <div key={m.key} className="space-y-2">
                            <div className="text-sm font-medium text-light-gray-600 dark:text-gray-300">
                              {m.icon} {m.label}
                            </div>
                            {slot ? (
                              <div className="bg-white dark:bg-gray-600 p-3 rounded border border-light-gray-200 dark:border-gray-500">
                                <Link to={`/recettes/${slot.recipeId}`} className="block font-medium text-light-gray-900 dark:text-white text-sm mb-2 hover:underline">
                                  {slot.name}
                                </Link>
                                <div className="mb-2">
                                  <ServingsStepper dayKey={key} mealKey={m.key} slot={slot} />
                                </div>
                                <div className="text-xs text-light-gray-600 dark:text-gray-300 space-y-1 mb-2">
                                  <div>💰 Coût : {formatPrice(details.cost)}</div>
                                  <div>⏱️ Temps : {details.time} min</div>
                                  <div>🍎 Calories : {details.calories} kcal</div>
                                </div>
                                <div className="flex gap-2">
                                  <Link
                                    to={selectUrl(key, m.key)}
                                    className="flex-1 text-xs bg-light-blue-100 dark:bg-light-blue-900/30 text-light-blue-600 dark:text-light-blue-400 py-1.5 px-2 rounded hover:bg-light-blue-200 dark:hover:bg-light-blue-900/50 transition-colors text-center"
                                  >
                                    Changer
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => removeMeal(key, m.key)}
                                    className="text-xs text-red-600 dark:text-red-400 py-1.5 px-2 rounded hover:bg-red-50 dark:hover:bg-red-900/20"
                                  >
                                    Retirer
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <Link
                                to={selectUrl(key, m.key)}
                                className="block w-full text-xs bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 py-2 px-3 rounded border-2 border-dashed border-green-300 dark:border-green-600 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors text-center"
                              >
                                + Ajouter une recette
                              </Link>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {(dayTotals.cost > 0 || dayTotals.calories > 0) && (
                      <div className="mt-4 pt-3 border-t border-light-gray-300 dark:border-gray-500 flex flex-wrap justify-between items-center gap-2 text-sm">
                        <span className="font-semibold text-light-gray-900 dark:text-white">Total de la journée :</span>
                        <div className="flex gap-4">
                          <span className="text-light-blue-600 dark:text-light-blue-400 font-medium">💰 {formatPrice(dayTotals.cost)}</span>
                          <span className="text-orange-600 dark:text-orange-400 font-medium">🍎 {dayTotals.calories} kcal</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {days.every(({ key }) => !MEALS.some((m) => weeklyPlan[key][m.key])) && (
                <div className="text-center py-8">
                  <div className="text-light-gray-400 dark:text-gray-500 text-lg mb-4">🍽️</div>
                  <p className="text-light-gray-500 dark:text-gray-400 italic mb-4">Aucun repas planifié pour le moment</p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Link to="/ajouter-recette" className="bg-green-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-green-700 transition-colors">
                      + Créer une recette
                    </Link>
                    <p className="text-sm text-light-gray-400 dark:text-gray-500 self-center">
                      ou touchez un repas de la semaine pour choisir une recette
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Actions : liste de courses, coût total, export */}
          <PlanningActions
            days={days}
            meals={MEALS}
            weeklyPlan={weeklyPlan}
            mondayISO={mondayISO}
            getRecipeDetails={getRecipeDetails}
          />
        </div>
      </div>
    </div>
  );
};

export default Planning;
