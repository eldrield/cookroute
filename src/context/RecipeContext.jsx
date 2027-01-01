import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { apiFetch as apiCall } from '../lib/api';

const RecipeContext = createContext();

// L'API renvoie chaque ingrédient de recette avec son ingrédient de référence imbriqué
// ({ quantity, unit, ingredient: { name, category } }) ; l'interface attend `name` à plat.
const normalizeRecipe = (recipe) =>
  recipe && {
    ...recipe,
    ingredients: (recipe.ingredients ?? []).map((ri) => ({
      ...ri,
      name: ri.name ?? ri.ingredient?.name ?? '',
      category: ri.category ?? ri.ingredient?.category ?? null,
    })),
    // L'API stocke le temps d'une étape dans `timeMinutes` ; l'interface lit `time`
    steps: (recipe.steps ?? []).map((step) => ({ ...step, time: step.time ?? step.timeMinutes ?? 0 })),
  };

const numOrNull = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

/** Données envoyées à l'API pour créer ou modifier une recette. */
const toApiRecipe = (recipeData) => ({
  name: recipeData.name,
  description: recipeData.description || '',
  prepTime: recipeData.prepTime || 0,
  cookTime: recipeData.cookTime || 0,
  servings: recipeData.servings || 1,
  difficulty: recipeData.difficulty || 'FACILE',
  isPublic: recipeData.isPublic !== undefined ? recipeData.isPublic : false,
  ingredients:
    recipeData.ingredients?.map((ing) => ({
      name: ing.name,
      quantity: Number(ing.quantity) || 0,
      unit: ing.unit,
      category: ing.category || null,
      packagePrice: numOrNull(ing.packagePrice),
      packageQuantity: numOrNull(ing.packageQuantity),
      packageUnit: ing.packageUnit || null,
      calories: numOrNull(ing.calories),
      caloriesQuantity: numOrNull(ing.caloriesQuantity),
      caloriesUnit: ing.caloriesUnit || null,
    })) || [],
  steps:
    recipeData.steps
      ?.filter((step) => step.description?.trim())
      .map((step) => ({ description: step.description, time: step.time || 0 })) || [],
});



export const useRecipes = () => {
  const context = useContext(RecipeContext);
  if (!context) {
    throw new Error('useRecipes must be used within a RecipeProvider');
  }
  return context;
};

export const RecipeProvider = ({ children }) => {
  const { user } = useAuth();
  const [recipes, setRecipes] = useState([]);
  const [savedRecipes, setSavedRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Charger les recettes depuis l'API
  const fetchRecipes = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Le serveur identifie l'utilisateur par sa session : publiques + mes recettes
      const data = await apiCall('/recipes?limit=100');
      setRecipes((data.recipes || []).map(normalizeRecipe));
    } catch (err) {
      setError(err.message);
      console.error('Erreur lors du chargement des recettes:', err);
    } finally {
      setLoading(false);
    }
  };

  // Recharger les recettes à la connexion / déconnexion (les recettes privées changent)
  useEffect(() => {
    fetchRecipes();
    fetchSaved();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Ajouter une nouvelle recette
  const addRecipe = async (recipeData) => {
    try {
      setError(null);
      const data = await apiCall('/recipes', { method: 'POST', body: JSON.stringify(toApiRecipe(recipeData)) });
      const created = normalizeRecipe(data.recipe);
      setRecipes((prev) => [...prev, created]);
      return created;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // Supprimer une recette
  const deleteRecipe = async (id) => {
    try {
      setError(null);
      await apiCall(`/recipes/${id}`, { method: 'DELETE' });
      setRecipes((prev) => prev.filter((recipe) => recipe.id !== id));
      setSavedRecipes((prev) => prev.filter((recipe) => recipe.id !== id));
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // Mettre à jour une recette
  const updateRecipe = async (id, recipeData) => {
    try {
      setError(null);
      const data = await apiCall(`/recipes/${id}`, { method: 'PUT', body: JSON.stringify(toApiRecipe(recipeData)) });
      const updated = normalizeRecipe(data.recipe);
      const replace = (list) => list.map((recipe) => (recipe.id === id ? updated : recipe));
      setRecipes(replace);
      setSavedRecipes(replace);
      return updated;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // Recettes sauvegardées (favoris) de l'utilisateur connecté
  const fetchSaved = async () => {
    if (!user) {
      setSavedRecipes([]);
      return;
    }
    try {
      const data = await apiCall('/recipes/saved');
      setSavedRecipes((data.recipes || []).map(normalizeRecipe));
    } catch (err) {
      console.error('Erreur lors du chargement des recettes sauvegardées:', err);
    }
  };

  const isSaved = (id) => savedRecipes.some((recipe) => recipe.id === id);

  // Sauvegarder ou retirer une recette (mise à jour immédiate, annulée si le serveur refuse)
  const toggleSaved = async (recipe) => {
    const wasSaved = isSaved(recipe.id);
    setSavedRecipes((prev) => (wasSaved ? prev.filter((r) => r.id !== recipe.id) : [recipe, ...prev]));
    try {
      await apiCall(`/recipes/${recipe.id}/save`, { method: wasSaved ? 'DELETE' : 'PUT' });
    } catch (err) {
      setSavedRecipes((prev) => (wasSaved ? [recipe, ...prev] : prev.filter((r) => r.id !== recipe.id)));
      throw err;
    }
  };

  // Récupérer une recette par ID
  const getRecipe = async (id) => {
    try {
      setError(null);
      const data = await apiCall(`/recipes/${id}`);
      return normalizeRecipe(data.recipe);
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // Rechercher des recettes
  const searchRecipes = async (searchParams = {}) => {
    try {
      setError(null);
      const queryParams = new URLSearchParams();
      
      Object.entries(searchParams).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          queryParams.append(key, value);
        }
      });

      const queryString = queryParams.toString();
      const endpoint = `/recipes${queryString ? `?${queryString}` : ''}`;
      
      const data = await apiCall(endpoint);
      return data;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const value = {
    recipes,
    savedRecipes,
    isSaved,
    toggleSaved,
    loading,
    error,
    addRecipe,
    deleteRecipe,
    updateRecipe,
    getRecipe,
    searchRecipes,
    fetchRecipes,
    // Fonction utilitaire pour réinitialiser l'erreur
    clearError: () => setError(null)
  };

  return (
    <RecipeContext.Provider value={value}>
      {children}
    </RecipeContext.Provider>
  );
};
