import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRecipes } from '../context/RecipeContext';
import { useI18n } from '../context/I18nContext';

const Recipes = () => {
  const { recipes } = useRecipes();
  const { formatPrice } = useI18n();
  const [activeTab, setActiveTab] = useState('mes-recettes');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('recent'); // recent, name, cost, time

  // Filtrer et trier les recettes
  const filteredAndSortedRecipes = recipes
    .filter(recipe =>
      recipe.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      recipe.ingredients?.some(ingredient => 
        ingredient.name.toLowerCase().includes(searchTerm.toLowerCase())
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
        case 'recent':
        default:
          return (b.id || 0) - (a.id || 0); // Plus récent en premier
      }
    });

  // Calculer le coût total d'une recette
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
                  <span
                    key={index}
                    className="inline-block bg-light-gray-100 dark:bg-gray-700 text-light-gray-700 dark:text-gray-300 px-2 py-1 rounded-full text-xs"
                  >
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
          
          {/* Actions */}
          <div className="flex gap-2">
            <Link
              to={`/recettes/${recipe.id}`}
              className="flex-1 bg-light-blue-600 text-white px-3 py-2 rounded-md text-sm font-medium hover:bg-light-blue-700 transition-colors text-center"
            >
              Voir détails
            </Link>
            <button className="px-3 py-2 border border-light-gray-300 dark:border-gray-600 text-light-gray-700 dark:text-gray-300 rounded-md text-sm hover:bg-light-gray-50 dark:hover:bg-gray-700 transition-colors">
              ⭐
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header de la page */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 transition-colors">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-3xl font-bold text-light-gray-900 dark:text-white">
                Mes Recettes
              </h1>
              <p className="text-light-gray-600 dark:text-gray-300 mt-2">
                Gérez vos recettes créées et sauvegardées
              </p>
            </div>
            
            <Link
              to="/ajouter-recette"
              className="bg-light-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-light-blue-700 transition-colors shadow-sm flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nouvelle recette
            </Link>
          </div>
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
                </select>
              </div>
            </div>
            
            {/* Deuxième ligne : Onglets */}
            <div className="flex justify-center sm:justify-start">
              <div className="flex bg-light-gray-100 dark:bg-gray-700 rounded-lg p-1">
                <button
                  onClick={() => setActiveTab('mes-recettes')}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeTab === 'mes-recettes'
                      ? 'bg-white dark:bg-gray-600 text-light-blue-600 dark:text-light-blue-400 shadow-sm'
                      : 'text-light-gray-600 dark:text-gray-300 hover:text-light-gray-900 dark:hover:text-white'
                  }`}
                >
                  Mes recettes ({recipes.length})
                </button>
                <button
                  onClick={() => setActiveTab('sauvegardees')}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    activeTab === 'sauvegardees'
                      ? 'bg-white dark:bg-gray-600 text-light-blue-600 dark:text-light-blue-400 shadow-sm'
                      : 'text-light-gray-600 dark:text-gray-300 hover:text-light-gray-900 dark:hover:text-white'
                  }`}
                >
                  Sauvegardées (0)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Contenu principal */}
        <div className="mb-8">
          {activeTab === 'mes-recettes' && (
            <div>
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
                  <p className="text-light-gray-600 dark:text-gray-300 mb-6 max-w-md mx-auto">
                    Commencez par créer votre première recette pour la voir apparaître ici.
                  </p>
                  <Link
                    to="/ajouter-recette"
                    className="inline-flex items-center gap-2 bg-light-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-light-blue-700 transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Créer ma première recette
                  </Link>
                </div>
              ) : (
                // Aucun résultat de recherche
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-12 text-center transition-colors">
                  <div className="text-6xl mb-4">🔍</div>
                  <h3 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-2">
                    Aucune recette trouvée
                  </h3>
                  <p className="text-light-gray-600 dark:text-gray-300 mb-4">
                    Aucune recette ne correspond à votre recherche "{searchTerm}".
                  </p>
                  <button
                    onClick={() => setSearchTerm('')}
                    className="text-light-blue-600 dark:text-light-blue-400 hover:text-light-blue-700 dark:hover:text-light-blue-300 font-medium"
                  >
                    Effacer la recherche
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'sauvegardees' && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-12 text-center transition-colors">
              <div className="text-6xl mb-4">⭐</div>
              <h3 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-2">
                Fonctionnalité à venir
              </h3>
              <p className="text-light-gray-600 dark:text-gray-300">
                La sauvegarde de recettes externes sera bientôt disponible.
              </p>
            </div>
          )}
        </div>

        {/* Statistiques */}
        {recipes.length > 0 && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <h2 className="text-lg font-semibold text-light-gray-900 dark:text-white mb-4">
              Statistiques
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-light-blue-600 dark:text-light-blue-400">
                  {recipes.length}
                </div>
                <div className="text-sm text-light-gray-600 dark:text-gray-300">
                  Recettes créées
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                  {recipes.reduce((sum, recipe) => sum + calculateRecipeTime(recipe), 0)}
                </div>
                <div className="text-sm text-light-gray-600 dark:text-gray-300">
                  Minutes totales
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {recipes.reduce((sum, recipe) => sum + (recipe.ingredients?.length || 0), 0)}
                </div>
                <div className="text-sm text-light-gray-600 dark:text-gray-300">
                  Ingrédients utilisés
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                  {formatPrice(recipes.reduce((sum, recipe) => sum + calculateRecipeCost(recipe), 0))}
                </div>
                <div className="text-sm text-light-gray-600 dark:text-gray-300">
                  Coût total
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                  {recipes.reduce((sum, recipe) => sum + calculateRecipeCalories(recipe), 0)}
                </div>
                <div className="text-sm text-light-gray-600 dark:text-gray-300">
                  Calories totales
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Recipes;
