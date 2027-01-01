import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { recipeCost, recipeCalories, recipePackagesCost, ingredientCost, scaleRecipe } from '../../shared/recipeMath.js';
import { useRecipes } from '../context/RecipeContext';
import { useI18n } from '../context/I18nContext';
import { useAuth } from '../context/AuthContext';
import AddToPlanning from '../components/AddToPlanning';

const formatQuantity = (q) => Number(Number(q).toFixed(2)).toLocaleString('fr-CA');

const RecipeDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { recipes, savedRecipes, getRecipe, deleteRecipe, isSaved, toggleSaved, loading } = useRecipes();
  const { formatPrice } = useI18n();
  const { user } = useAuth();
  const recipeId = parseInt(id);

  // La recette est d'abord cherchée dans la liste déjà chargée, sinon demandée à l'API (lien direct)
  const listed = recipes.find((r) => r.id === recipeId) ?? savedRecipes.find((r) => r.id === recipeId);
  const [fetched, setFetched] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [servings, setServings] = useState(null);
  const [showPlanning, setShowPlanning] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (listed || loading || !recipeId) return;
    let cancelled = false;
    getRecipe(recipeId)
      .then((r) => !cancelled && setFetched(r))
      .catch(() => !cancelled && setNotFound(true));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipeId, listed, loading]);

  const baseRecipe = listed ?? (fetched?.id === recipeId ? fetched : null);

  if (!baseRecipe && !notFound) {
    return (
      <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 text-center text-light-gray-500 dark:text-gray-400">
        Chargement de la recette…
      </div>
    );
  }

  if (!baseRecipe) {
    return (
      <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-12 text-center transition-colors">
            <div className="text-6xl mb-4">❌</div>
            <h1 className="text-2xl font-bold text-light-gray-900 dark:text-white mb-2">
              Recette introuvable
            </h1>
            <p className="text-light-gray-600 dark:text-gray-300 mb-6">
              La recette que vous recherchez n'existe pas ou a été supprimée.
            </p>
            <Link
              to="/recettes"
              className="inline-flex items-center gap-2 bg-light-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-light-blue-700 transition-colors"
            >
              ← Retour aux recettes
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Portions affichées : par défaut celles de la recette, quantités et coûts suivent
  const baseServings = baseRecipe.servings || 1;
  const shownServings = servings ?? baseServings;
  const recipe = scaleRecipe(baseRecipe, shownServings);
  const isOwner = !!user && (baseRecipe.userId === user.id || user.role === 'ADMIN');
  const saved = isSaved(baseRecipe.id);

  const handleSave = async () => {
    if (!user) return navigate('/connexion');
    setActionError(null);
    try {
      await toggleSaved(baseRecipe);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Supprimer « ${baseRecipe.name} » ? Elle sera aussi retirée de votre planning.`)) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteRecipe(baseRecipe.id);
      navigate('/recettes');
    } catch (err) {
      setActionError(err.message);
      setDeleting(false);
    }
  };

  // Calculer le coût total de la recette
  const calculateRecipeCost = () => recipeCost(recipe);

  // Calculer les calories totales de la recette
  const calculateRecipeCalories = () => recipeCalories(recipe);

  // Calculer le coût total au commerce
  const calculateCommerceCost = () => recipePackagesCost(recipe);

  const totalCost = calculateRecipeCost();
  const totalCalories = calculateRecipeCalories();
  const totalCommerceCost = calculateCommerceCost();
  const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Navigation */}
        <div className="mb-6">
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 text-light-gray-600 dark:text-gray-300 hover:text-light-blue-600 dark:hover:text-light-blue-400 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Retour
          </button>
        </div>

        {/* Header de la recette */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 transition-colors">
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Image placeholder */}
            <div className="lg:w-1/3">
              <div className="h-64 bg-gradient-to-br from-light-blue-100 to-light-blue-200 dark:from-light-blue-900/30 dark:to-light-blue-800/30 rounded-lg flex items-center justify-center">
                <div className="text-8xl">🍽️</div>
              </div>
            </div>
            
            {/* Informations principales */}
            <div className="lg:w-2/3">
              <h1 className="text-3xl font-bold text-light-gray-900 dark:text-white mb-4">
                {recipe.name}
              </h1>
              
              {/* Statistiques */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
                <div className="text-center p-3 bg-light-gray-50 dark:bg-gray-700 rounded-lg">
                  <div className="text-2xl mb-1">⏱️</div>
                  <div className="text-sm text-light-gray-600 dark:text-gray-300">Préparation</div>
                  <div className="font-semibold text-light-gray-900 dark:text-white">{recipe.prepTime || 0} min</div>
                </div>
                <div className="text-center p-3 bg-light-gray-50 dark:bg-gray-700 rounded-lg">
                  <div className="text-2xl mb-1">🔥</div>
                  <div className="text-sm text-light-gray-600 dark:text-gray-300">Cuisson</div>
                  <div className="font-semibold text-light-gray-900 dark:text-white">{recipe.cookTime || 0} min</div>
                </div>
                <div className="text-center p-3 bg-light-gray-50 dark:bg-gray-700 rounded-lg">
                  <div className="text-2xl mb-1">⏰</div>
                  <div className="text-sm text-light-gray-600 dark:text-gray-300">Total</div>
                  <div className="font-semibold text-light-gray-900 dark:text-white">{totalTime} min</div>
                </div>
                <div className="text-center p-3 bg-light-gray-50 dark:bg-gray-700 rounded-lg">
                  <div className="text-2xl mb-1">💰</div>
                  <div className="text-sm text-light-gray-600 dark:text-gray-300">Coût</div>
                  <div className="font-semibold text-light-gray-900 dark:text-white">{formatPrice(totalCost)}</div>
                </div>
                <div className="text-center p-3 bg-light-gray-50 dark:bg-gray-700 rounded-lg">
                  <div className="text-2xl mb-1">🍎</div>
                  <div className="text-sm text-light-gray-600 dark:text-gray-300">Calories</div>
                  <div className="font-semibold text-orange-600 dark:text-orange-400">{totalCalories} kcal</div>
                </div>
              </div>
              
              {/* Portions */}
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span className="text-sm text-light-gray-600 dark:text-gray-300">Portions</span>
                <div className="flex items-center rounded-lg border border-light-gray-300 dark:border-gray-600">
                  <button
                    type="button"
                    aria-label="Une portion de moins"
                    onClick={() => setServings(Math.max(1, shownServings - 1))}
                    className="px-3 py-1 text-lg text-light-gray-700 dark:text-gray-200 disabled:opacity-40"
                    disabled={shownServings <= 1}
                  >
                    −
                  </button>
                  <span className="min-w-[2.5rem] text-center font-semibold text-light-gray-900 dark:text-white">{shownServings}</span>
                  <button
                    type="button"
                    aria-label="Une portion de plus"
                    onClick={() => setServings(Math.min(50, shownServings + 1))}
                    className="px-3 py-1 text-lg text-light-gray-700 dark:text-gray-200 disabled:opacity-40"
                    disabled={shownServings >= 50}
                  >
                    +
                  </button>
                </div>
                {shownServings !== baseServings && (
                  <button type="button" onClick={() => setServings(null)} className="text-sm text-light-blue-600 dark:text-light-blue-400">
                    Revenir à {baseServings}
                  </button>
                )}
                <span className="text-sm text-light-gray-500 dark:text-gray-400">
                  {formatPrice(totalCost / shownServings)} / portion
                </span>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleSave}
                  aria-pressed={saved}
                  className={`px-5 py-2 rounded-lg font-semibold transition-colors ${
                    saved
                      ? 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-300'
                      : 'bg-light-blue-600 text-white hover:bg-light-blue-700'
                  }`}
                >
                  {saved ? '★ Sauvegardée' : '☆ Sauvegarder'}
                </button>
                <button
                  type="button"
                  onClick={() => (user ? setShowPlanning((v) => !v) : navigate('/connexion'))}
                  aria-expanded={showPlanning}
                  className="bg-green-600 text-white px-5 py-2 rounded-lg font-semibold hover:bg-green-700 transition-colors"
                >
                  📋 Ajouter au planning
                </button>
                {isOwner && (
                  <>
                    <Link
                      to={`/recettes/${baseRecipe.id}/modifier`}
                      className="border border-light-gray-300 dark:border-gray-600 text-light-gray-700 dark:text-gray-300 px-5 py-2 rounded-lg font-semibold hover:bg-light-gray-50 dark:hover:bg-gray-700 transition-colors"
                    >
                      ✏️ Modifier
                    </Link>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={deleting}
                      className="border border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 px-5 py-2 rounded-lg font-semibold hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
                    >
                      🗑️ {deleting ? 'Suppression…' : 'Supprimer'}
                    </button>
                  </>
                )}
              </div>
              {actionError && <p className="mt-3 text-sm text-red-600">{actionError}</p>}
              {showPlanning && (
                <AddToPlanning recipe={baseRecipe} defaultServings={shownServings} onDone={() => setShowPlanning(false)} />
              )}
            </div>
          </div>
        </div>

        {baseRecipe.description && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 text-light-gray-700 dark:text-gray-300 whitespace-pre-line transition-colors">
            {baseRecipe.description}
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Ingrédients */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-4 flex items-center gap-2">
              🥘 Ingrédients
              <span className="text-sm font-normal text-light-gray-500 dark:text-gray-400">
                ({recipe.ingredients?.length || 0})
              </span>
            </h2>
            
            {recipe.ingredients && recipe.ingredients.length > 0 ? (
              <div className="space-y-3">
                {recipe.ingredients.map((ingredient, index) => {
                  const lineCost = ingredientCost(ingredient) ?? 0;
                  
                  return (
                    <div key={index} className="flex items-center justify-between p-3 bg-light-gray-50 dark:bg-gray-700 rounded-lg">
                      <div className="flex-1">
                        <div className="font-medium text-light-gray-900 dark:text-white">
                          {ingredient.name}
                          {ingredient.brand && (
                            <span className="text-sm text-light-gray-500 dark:text-gray-400 ml-2">
                              ({ingredient.brand})
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-light-gray-600 dark:text-gray-300">
                          {formatQuantity(ingredient.quantity)} {ingredient.unit}
                        </div>
                      </div>
                      {lineCost > 0 && (
                        <div className="text-right">
                          <div className="font-semibold text-light-gray-900 dark:text-white">
                            {formatPrice(lineCost)}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                
                {/* Coûts totaux */}
                <div className="border-t border-light-gray-200 dark:border-gray-600 pt-3 mt-4 space-y-2">
                  <div className="flex justify-between items-center text-sm text-light-gray-600 dark:text-gray-400">
                    <span>Coût total au commerce :</span>
                    <span>{formatPrice(totalCommerceCost)}</span>
                  </div>
                  <div className="flex justify-between items-center font-semibold text-light-gray-900 dark:text-white">
                    <span>Coût de la recette :</span>
                    <span>{formatPrice(totalCost)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-light-gray-500 dark:text-gray-400 italic">
                Aucun ingrédient renseigné
              </p>
            )}
          </div>

          {/* Étapes de préparation */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-4 flex items-center gap-2">
              📝 Étapes de préparation
              <span className="text-sm font-normal text-light-gray-500 dark:text-gray-400">
                ({recipe.steps?.length || 0})
              </span>
            </h2>
            
            {recipe.steps && recipe.steps.length > 0 ? (
              <div className="space-y-4">
                {recipe.steps.map((step, index) => (
                  <div key={index} className="flex gap-4">
                    <div className="flex-shrink-0 w-8 h-8 bg-light-blue-100 dark:bg-light-blue-900/30 text-light-blue-600 dark:text-light-blue-400 rounded-full flex items-center justify-center font-semibold text-sm">
                      {index + 1}
                    </div>
                    <div className="flex-1 pt-1">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-medium text-light-gray-900 dark:text-white">
                          Étape {index + 1}
                        </h4>
                        {step.time > 0 && (
                          <span className="text-sm text-orange-600 dark:text-orange-400 font-medium">
                            ⏱️ {step.time} min
                          </span>
                        )}
                      </div>
                      <p className="text-light-gray-700 dark:text-gray-300 leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-light-gray-500 dark:text-gray-400 italic">
                Aucune étape de préparation renseignée
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RecipeDetail;
