import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useRecipes } from '../context/RecipeContext';
import { useI18n } from '../context/I18nContext';
import { useAuth } from '../context/AuthContext';
import { planningService, dateOfDay, mondayOf, toISODate } from '../services/planningService';

const SelectRecipeForPlanning = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { recipes } = useRecipes();
  const { formatPrice } = useI18n();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('recent');

  // Récupérer les paramètres de l'URL
  const day = searchParams.get('day');
  const meal = searchParams.get('meal');
  const week = searchParams.get('week');
  const { isAuthenticated } = useAuth();
  const [saveError, setSaveError] = useState(null);

  // Filtrer et trier les recettes
  const filteredAndSortedRecipes = recipes
    .filter(recipe =>
      recipe.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      recipe.ingredients?.some(ingredient => 
        ingredient.name?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    )
    .sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'cost':
          return calculateRecipeCost(a) - calculateRecipeCost(b);
        case 'time':
          return calculateRecipeTime(a) - calculateRecipeTime(b);
        case 'calories':
          return calculateRecipeCalories(b) - calculateRecipeCalories(a);
        case 'recent':
        default:
          return (b.id || 0) - (a.id || 0);
      }
    });

  // Calculer le coût d'une recette
  const calculateRecipeCost = (recipe) => {
    if (!recipe.ingredients) return 0;
    return recipe.ingredients.reduce((total, ingredient) => {
      if (ingredient.packagePrice && ingredient.packageQuantity && ingredient.quantity) {
        const pricePerUnit = ingredient.packagePrice / ingredient.packageQuantity;
        return total + (pricePerUnit * ingredient.quantity);
      }
      return total;
    }, 0);
  };

  // Calculer le temps total d'une recette
  const calculateRecipeTime = (recipe) => {
    return (recipe.prepTime || 0) + (recipe.cookTime || 0);
  };

  // Calculer les calories totales d'une recette
  const calculateRecipeCalories = (recipe) => {
    if (!recipe.ingredients) return 0;
    return recipe.ingredients.reduce((total, ingredient) => {
      if (!ingredient.calories || !ingredient.caloriesQuantity || !ingredient.quantity) return total;
      
      let ratio = ingredient.quantity / ingredient.caloriesQuantity;
      
      // Ajustement pour les unités courantes
      if (ingredient.unit === 'kg' && ingredient.caloriesUnit === 'g') ratio *= 1000;
      if (ingredient.unit === 'g' && ingredient.caloriesUnit === 'kg') ratio /= 1000;
      if (ingredient.unit === 'l' && ingredient.caloriesUnit === 'ml') ratio *= 1000;
      if (ingredient.unit === 'ml' && ingredient.caloriesUnit === 'l') ratio /= 1000;
      
      return total + Math.round(ingredient.calories * ratio);
    }, 0);
  };

  // Gérer la sélection d'une recette : enregistrée sur le compte via l'API
  const handleRecipeSelect = async (recipe) => {
    if (!isAuthenticated) {
      navigate('/connexion');
      return;
    }
    try {
      setSaveError(null);
      await planningService.setMeal(dateOfDay(week ?? toISODate(mondayOf(new Date())), day), meal, recipe.id);
      navigate('/planification');
    } catch (err) {
      setSaveError(err.message);
    }
  };

  // Traduire les noms des jours et repas
  const translateDay = (dayKey) => {
    const translations = {
      'lundi': 'Lundi',
      'mardi': 'Mardi', 
      'mercredi': 'Mercredi',
      'jeudi': 'Jeudi',
      'vendredi': 'Vendredi',
      'samedi': 'Samedi',
      'dimanche': 'Dimanche'
    };
    return translations[dayKey] || dayKey;
  };

  const translateMeal = (mealKey) => {
    const translations = {
      'matin': 'Matin',
      'midi': 'Midi',
      'soir': 'Soir'
    };
    return translations[mealKey] || mealKey;
  };

  // Composant pour afficher une carte de recette
  const RecipeCard = ({ recipe }) => {
    const cost = calculateRecipeCost(recipe);
    const time = calculateRecipeTime(recipe);
    const calories = calculateRecipeCalories(recipe);

    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-light-gray-200 dark:border-gray-600 hover:shadow-md dark:hover:shadow-gray-700/50 transition-all duration-200">
        {/* Image placeholder */}
        <div className="h-48 bg-gradient-to-br from-light-blue-100 to-light-blue-200 dark:from-light-blue-900/30 dark:to-light-blue-800/30 rounded-t-lg flex items-center justify-center">
          <div className="text-6xl">🍽️</div>
        </div>
        
        {/* Contenu */}
        <div className="p-4">
          <h3 className="text-lg font-semibold text-light-gray-900 dark:text-white mb-2 line-clamp-2">
            {recipe.name}
          </h3>
          
          {/* Statistiques */}
          <div className="grid grid-cols-2 gap-2 text-sm text-light-gray-600 dark:text-gray-300 mb-3">
            <div className="flex items-center gap-1">
              <span>⏱️</span>
              <span>{time} min</span>
            </div>
            <div className="flex items-center gap-1">
              <span>💰</span>
              <span>{formatPrice(cost)}</span>
            </div>
            <div className="flex items-center gap-1">
              <span>🍎</span>
              <span>{calories} kcal</span>
            </div>
            <div className="flex items-center gap-1">
              <span>🥘</span>
              <span>{recipe.ingredients?.length || 0} ing.</span>
            </div>
          </div>
          
          {/* Ingrédients principaux */}
          {recipe.ingredients && recipe.ingredients.length > 0 && (
            <div className="mb-3">
              <div className="text-xs text-light-gray-500 dark:text-gray-400 mb-1">Ingrédients principaux :</div>
              <div className="flex flex-wrap gap-1">
                {recipe.ingredients.slice(0, 3).map((ingredient, index) => (
                  <span key={index} className="inline-block bg-light-gray-100 dark:bg-gray-700 text-light-gray-600 dark:text-gray-300 px-2 py-1 rounded text-xs">
                    {ingredient.name}
                  </span>
                ))}
                {recipe.ingredients.length > 3 && (
                  <span className="inline-block text-light-gray-500 dark:text-gray-400 px-2 py-1 text-xs">
                    +{recipe.ingredients.length - 3} autres
                  </span>
                )}
              </div>
            </div>
          )}
          
          {/* Bouton de sélection */}
          <button
            onClick={() => handleRecipeSelect(recipe)}
            className="w-full bg-green-600 text-white px-3 py-2 rounded-md text-sm font-medium hover:bg-green-700 transition-colors"
          >
            Sélectionner cette recette
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {saveError && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            Impossible d'enregistrer le repas : {saveError}
          </div>
        )}

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 text-light-gray-600 dark:text-gray-300 hover:text-light-gray-900 dark:hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Retour
            </button>
          </div>
          
          <h1 className="text-3xl font-bold text-light-gray-900 dark:text-white mb-2">
            Sélectionner une recette
          </h1>
          
          {day && meal && (
            <p className="text-light-gray-600 dark:text-gray-300">
              Pour le <span className="font-semibold">{translateMeal(meal)}</span> du <span className="font-semibold">{translateDay(day)}</span>
            </p>
          )}
        </div>

        {/* Barre de recherche et filtres */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 transition-colors">
          <div className="flex flex-col gap-4">
            {/* Première ligne : Recherche et Tri */}
            <div className="flex flex-col sm:flex-row gap-4">
              {/* Barre de recherche */}
              <div className="flex-1">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-light-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    placeholder="Rechercher une recette ou un ingrédient..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md leading-5 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white placeholder-light-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500"
                  />
                </div>
              </div>
              
              {/* Sélecteur de tri */}
              <div className="sm:w-48">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="block w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500"
                >
                  <option value="recent">Plus récentes</option>
                  <option value="name">Nom (A-Z)</option>
                  <option value="cost">Coût croissant</option>
                  <option value="time">Temps croissant</option>
                  <option value="calories">Calories décroissantes</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Liste des recettes */}
        <div className="mb-8">
          {filteredAndSortedRecipes.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredAndSortedRecipes.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} />
              ))}
            </div>
          ) : recipes.length === 0 ? (
            // Aucune recette créée
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-12 text-center transition-colors">
              <div className="text-6xl mb-4">👨‍🍳</div>
              <h3 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-2">
                Aucune recette créée
              </h3>
              <p className="text-light-gray-600 dark:text-gray-300 mb-6">
                Commencez par créer votre première recette pour pouvoir la planifier
              </p>
              <button
                onClick={() => navigate('/ajouter-recette')}
                className="bg-light-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-light-blue-700 transition-colors"
              >
                Créer ma première recette
              </button>
            </div>
          ) : (
            // Aucun résultat de recherche
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-12 text-center transition-colors">
              <div className="text-6xl mb-4">🔍</div>
              <h3 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-2">
                Aucune recette trouvée
              </h3>
              <p className="text-light-gray-600 dark:text-gray-300 mb-6">
                Essayez avec d'autres mots-clés ou créez une nouvelle recette
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={() => setSearchTerm('')}
                  className="bg-light-gray-200 dark:bg-gray-600 text-light-gray-700 dark:text-gray-300 px-6 py-2 rounded-lg font-semibold hover:bg-light-gray-300 dark:hover:bg-gray-500 transition-colors"
                >
                  Effacer la recherche
                </button>
                <button
                  onClick={() => navigate('/ajouter-recette')}
                  className="bg-light-blue-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-light-blue-700 transition-colors"
                >
                  Créer une nouvelle recette
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SelectRecipeForPlanning;
