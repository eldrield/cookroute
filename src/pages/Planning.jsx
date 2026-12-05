import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useRecipes } from '../context/RecipeContext';
import { useI18n } from '../context/I18nContext';
import { useUserSync } from '../hooks/useUserSync';
import WeekCalendar from '../components/WeekCalendar';
import { useAuth } from '../context/AuthContext';
import { planningService, emptyWeek, mondayOf, toISODate } from '../services/planningService';

const Planning = () => {
  const { recipes } = useRecipes();
  const { t, formatPrice } = useI18n();
  
  // Synchroniser avec les préférences utilisateur
  useUserSync();
  
  const [selectedWeek, setSelectedWeek] = useState(new Date());
  const [showWeekPicker, setShowWeekPicker] = useState(false);
  const { isAuthenticated } = useAuth();
  const [weeklyPlan, setWeeklyPlan] = useState(emptyWeek);
  const [planError, setPlanError] = useState(null);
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
  }, [mondayISO, isAuthenticated]);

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

  // Fonction pour obtenir les détails d'une recette par nom
  const getRecipeDetails = (recipeName) => {
    if (!recipeName) return null;
    const recipe = recipes.find(r => r.name === recipeName);
    if (!recipe) return { cost: '0.00', time: 0, calories: 0 };
    
    // Calculer le coût total de la recette
    const totalCost = recipe.ingredients?.reduce((sum, ingredient) => {
      if (ingredient.packagePrice && ingredient.packageQuantity && ingredient.quantity) {
        const pricePerUnit = ingredient.packagePrice / ingredient.packageQuantity;
        return sum + (pricePerUnit * ingredient.quantity);
      }
      return sum;
    }, 0) || 0;
    
    // Calculer les calories totales de la recette
    const totalCalories = recipe.ingredients?.reduce((sum, ingredient) => {
      if (!ingredient.calories || !ingredient.caloriesQuantity || !ingredient.quantity) return sum;
      
      let ratio = ingredient.quantity / ingredient.caloriesQuantity;
      
      // Ajustement pour les unités courantes
      if (ingredient.unit === 'kg' && ingredient.caloriesUnit === 'g') ratio *= 1000;
      if (ingredient.unit === 'g' && ingredient.caloriesUnit === 'kg') ratio /= 1000;
      if (ingredient.unit === 'l' && ingredient.caloriesUnit === 'ml') ratio *= 1000;
      if (ingredient.unit === 'ml' && ingredient.caloriesUnit === 'l') ratio /= 1000;
      
      return sum + Math.round(ingredient.calories * ratio);
    }, 0) || 0;
    
    const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);
    
    return {
      cost: totalCost.toFixed(2),
      time: totalTime,
      calories: totalCalories
    };
  };

  // Calculer les totaux d'une journée
  const getDayTotals = (dayMeals) => {
    const meals = [dayMeals.matin, dayMeals.midi, dayMeals.soir].filter(Boolean);
    const totals = meals.reduce((acc, mealName) => {
      const details = getRecipeDetails(mealName);
      if (details) {
        acc.cost += parseFloat(details.cost);
        acc.calories += details.calories;
      }
      return acc;
    }, { cost: 0, calories: 0 });
    
    return {
      cost: totals.cost.toFixed(2),
      calories: totals.calories
    };
  };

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
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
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
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-6 transition-colors">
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

        {/* Tableau de la semaine - Format colonnes */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-hidden transition-colors">
          <div className="overflow-x-auto">
            <table className="min-w-full">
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
                        {/* Matin */}
                        <div className="border-b border-light-gray-200 dark:border-gray-600 pb-2">
                          <div className="text-xs font-medium text-orange-600 dark:text-orange-400 mb-1">🌅 {t('planning.breakfast') || 'Matin'}</div>
                          <div className="min-h-[30px] flex items-center justify-center">
                            {weeklyPlan[key]?.matin ? (
                              <Link
                                to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=matin`}
                                className="bg-orange-50 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300 px-2 py-1 rounded text-xs font-medium hover:bg-orange-100 dark:hover:bg-orange-900/50 transition-colors cursor-pointer"
                              >
                                {weeklyPlan[key].matin}
                              </Link>
                            ) : (
                              <Link
                                to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=matin`}
                                className="text-light-gray-400 dark:text-gray-500 text-xs italic hover:text-light-gray-600 dark:hover:text-gray-300 transition-colors"
                              >
                                + {t('common.add') || 'Ajouter'}
                              </Link>
                            )}
                          </div>
                        </div>

                        {/* Midi */}
                        <div className="border-b border-light-gray-200 dark:border-gray-600 pb-2">
                          <div className="text-xs font-medium text-yellow-600 dark:text-yellow-400 mb-1">☀️ {t('planning.lunch') || 'Midi'}</div>
                          <div className="min-h-[30px] flex items-center justify-center">
                            {weeklyPlan[key]?.midi ? (
                              <Link
                                to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=midi`}
                                className="bg-yellow-50 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300 px-2 py-1 rounded text-xs font-medium hover:bg-yellow-100 dark:hover:bg-yellow-900/50 transition-colors cursor-pointer"
                              >
                                {weeklyPlan[key].midi}
                              </Link>
                            ) : (
                              <Link
                                to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=midi`}
                                className="text-light-gray-400 dark:text-gray-500 text-xs italic hover:text-light-gray-600 dark:hover:text-gray-300 transition-colors"
                              >
                                + {t('common.add') || 'Ajouter'}
                              </Link>
                            )}
                          </div>
                        </div>

                        {/* Soir */}
                        <div className="pb-2">
                          <div className="text-xs font-medium text-purple-600 dark:text-purple-400 mb-1">🌙 {t('planning.dinner') || 'Soir'}</div>
                          <div className="min-h-[30px] flex items-center justify-center">
                            {weeklyPlan[key]?.soir ? (
                              <Link
                                to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=soir`}
                                className="bg-purple-50 dark:bg-purple-900/30 text-purple-800 dark:text-purple-300 px-2 py-1 rounded text-xs font-medium hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors cursor-pointer"
                              >
                                {weeklyPlan[key].soir}
                              </Link>
                            ) : (
                              <Link
                                to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=soir`}
                                className="text-light-gray-400 dark:text-gray-500 text-xs italic hover:text-light-gray-600 dark:hover:text-gray-300 transition-colors"
                              >
                                + {t('common.add') || 'Ajouter'}
                              </Link>
                            )}
                          </div>
                        </div>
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
          <div className="p-6">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-6">
              {t('planning.weekSummary') || 'Résumé de la semaine'}
            </h2>
            
            {/* Grille des repas par jour */}
            <div className="grid gap-4">
              {days.map(({ key, label }) => {
                const dayMeals = weeklyPlan[key];
                const hasAnyMeal = dayMeals.matin || dayMeals.midi || dayMeals.soir;
                
                if (!hasAnyMeal) return null;
                
                return (
                  <div key={key} className="border border-light-gray-200 dark:border-gray-600 rounded-lg p-4 bg-light-gray-50 dark:bg-gray-700">
                    <h3 className="font-semibold text-light-gray-900 dark:text-white mb-3 text-lg">
                      {label}
                    </h3>
                    
                    <div className="grid md:grid-cols-3 gap-4">
                      {/* Matin */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-orange-600 dark:text-orange-400">🌅 Matin</span>
                        </div>
                        {dayMeals.matin ? (
                          <div className="bg-white dark:bg-gray-600 p-3 rounded border border-light-gray-200 dark:border-gray-500">
                            <div className="font-medium text-light-gray-900 dark:text-white text-sm mb-2">
                              {dayMeals.matin}
                            </div>
                            <div className="text-xs text-light-gray-600 dark:text-gray-300 space-y-1 mb-2">
                              {(() => {
                                const details = getRecipeDetails(dayMeals.matin);
                                return details ? (
                                  <>
                                    <div>💰 Coût: {formatPrice(Number(details.cost))}</div>
                                    <div>⏱️ Temps: {details.time} min</div>
                                    <div>🍎 Calories: {details.calories} kcal</div>
                                  </>
                                ) : (
                                  <div className="text-light-gray-400 dark:text-gray-500">Détails non disponibles</div>
                                );
                              })()}
                            </div>
                            <Link
                              to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=matin`}
                              className="block w-full text-xs bg-light-blue-100 dark:bg-light-blue-900/30 text-light-blue-600 dark:text-light-blue-400 py-1 px-2 rounded hover:bg-light-blue-200 dark:hover:bg-light-blue-900/50 transition-colors text-center"
                            >
                              Changer la recette
                            </Link>
                          </div>
                        ) : (
                          <Link 
                            to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=matin`}
                            className="block w-full text-xs bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 py-2 px-3 rounded border-2 border-dashed border-green-300 dark:border-green-600 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors text-center"
                          >
                            + Ajouter une recette
                          </Link>
                        )}
                      </div>
                      
                      {/* Midi */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-yellow-600 dark:text-yellow-400">☀️ Midi</span>
                        </div>
                        {dayMeals.midi ? (
                          <div className="bg-white dark:bg-gray-600 p-3 rounded border border-light-gray-200 dark:border-gray-500">
                            <div className="font-medium text-light-gray-900 dark:text-white text-sm mb-2">
                              {dayMeals.midi}
                            </div>
                            <div className="text-xs text-light-gray-600 dark:text-gray-300 space-y-1 mb-2">
                              {(() => {
                                const details = getRecipeDetails(dayMeals.midi);
                                return details ? (
                                  <>
                                    <div>💰 Coût: {formatPrice(Number(details.cost))}</div>
                                    <div>⏱️ Temps: {details.time} min</div>
                                    <div>🍎 Calories: {details.calories} kcal</div>
                                  </>
                                ) : (
                                  <div className="text-light-gray-400 dark:text-gray-500">Détails non disponibles</div>
                                );
                              })()}
                            </div>
                            <Link
                              to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=midi`}
                              className="block w-full text-xs bg-light-blue-100 dark:bg-light-blue-900/30 text-light-blue-600 dark:text-light-blue-400 py-1 px-2 rounded hover:bg-light-blue-200 dark:hover:bg-light-blue-900/50 transition-colors text-center"
                            >
                              Changer la recette
                            </Link>
                          </div>
                        ) : (
                          <Link 
                            to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=midi`}
                            className="block w-full text-xs bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 py-2 px-3 rounded border-2 border-dashed border-green-300 dark:border-green-600 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors text-center"
                          >
                            + Ajouter une recette
                          </Link>
                        )}
                      </div>
                      
                      {/* Soir */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-purple-600 dark:text-purple-400">🌙 Soir</span>
                        </div>
                        {dayMeals.soir ? (
                          <div className="bg-white dark:bg-gray-600 p-3 rounded border border-light-gray-200 dark:border-gray-500">
                            <div className="font-medium text-light-gray-900 dark:text-white text-sm mb-2">
                              {dayMeals.soir}
                            </div>
                            <div className="text-xs text-light-gray-600 dark:text-gray-300 space-y-1 mb-2">
                              {(() => {
                                const details = getRecipeDetails(dayMeals.soir);
                                return details ? (
                                  <>
                                    <div>💰 Coût: {formatPrice(Number(details.cost))}</div>
                                    <div>⏱️ Temps: {details.time} min</div>
                                    <div>🍎 Calories: {details.calories} kcal</div>
                                  </>
                                ) : (
                                  <div className="text-light-gray-400 dark:text-gray-500">Détails non disponibles</div>
                                );
                              })()}
                            </div>
                            <Link
                              to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=soir`}
                              className="block w-full text-xs bg-light-blue-100 dark:bg-light-blue-900/30 text-light-blue-600 dark:text-light-blue-400 py-1 px-2 rounded hover:bg-light-blue-200 dark:hover:bg-light-blue-900/50 transition-colors text-center"
                            >
                              Changer la recette
                            </Link>
                          </div>
                        ) : (
                          <Link 
                            to={`/selectionner-recette?week=${mondayISO}&day=${key}&meal=soir`}
                            className="block w-full text-xs bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 py-2 px-3 rounded border-2 border-dashed border-green-300 dark:border-green-600 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors text-center"
                          >
                            + Ajouter une recette
                          </Link>
                        )}
                      </div>
                    </div>
                    
                    {/* Totaux de la journée */}
                    {(() => {
                      const dayTotals = getDayTotals(dayMeals);
                      const hasMeals = dayMeals.matin || dayMeals.midi || dayMeals.soir;
                      
                      if (!hasMeals || (dayTotals.cost === '0.00' && dayTotals.calories === 0)) return null;
                      
                      return (
                        <div className="mt-4 pt-3 border-t border-light-gray-300 dark:border-gray-500">
                          <div className="flex justify-between items-center text-sm">
                            <span className="font-semibold text-light-gray-900 dark:text-white">
                              Total de la journée :
                            </span>
                            <div className="flex gap-4">
                              <span className="text-light-blue-600 dark:text-light-blue-400 font-medium">
                                💰 {formatPrice(Number(dayTotals.cost))}
                              </span>
                              <span className="text-orange-600 dark:text-orange-400 font-medium">
                                🍎 {dayTotals.calories} kcal
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
              
              {/* Message si aucun repas planifié */}
              {days.every(({ key }) => {
                const dayMeals = weeklyPlan[key];
                return !dayMeals.matin && !dayMeals.midi && !dayMeals.soir;
              }) && (
                <div className="text-center py-8">
                  <div className="text-light-gray-400 dark:text-gray-500 text-lg mb-4">🍽️</div>
                  <p className="text-light-gray-500 dark:text-gray-400 italic mb-4">
                    Aucun repas planifié pour le moment
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Link 
                      to="/ajouter-recette"
                      className="bg-green-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-green-700 transition-colors"
                    >
                      + Créer une recette
                    </Link>
                    <p className="text-sm text-light-gray-400 dark:text-gray-500 self-center">
                      ou cliquez sur les cases du tableau pour sélectionner des recettes existantes
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
          
          {/* Footer avec les actions */}
          <div className="bg-light-gray-50 dark:bg-gray-700 px-6 py-4 border-t border-light-gray-200 dark:border-gray-600">
            <div className="flex flex-wrap gap-3 justify-center sm:justify-start">
              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-light-blue-600 dark:text-light-blue-400 bg-white dark:bg-gray-600 border border-light-blue-200 dark:border-light-blue-500 rounded-lg hover:bg-light-blue-50 dark:hover:bg-gray-500 transition-colors">
                📋 Générer liste de courses
              </button>
              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-green-600 dark:text-green-400 bg-white dark:bg-gray-600 border border-green-200 dark:border-green-500 rounded-lg hover:bg-green-50 dark:hover:bg-gray-500 transition-colors">
                💰 Calculer coût total
              </button>
              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-purple-600 dark:text-purple-400 bg-white dark:bg-gray-600 border border-purple-200 dark:border-purple-500 rounded-lg hover:bg-purple-50 dark:hover:bg-gray-500 transition-colors">
                📤 Exporter planning
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Planning;
