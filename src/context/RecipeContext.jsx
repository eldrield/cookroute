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
  };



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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Ajouter une nouvelle recette
  const addRecipe = async (recipeData) => {
    try {
      setError(null);
      
      // Transformer les données pour l'API
      const apiRecipeData = {
        name: recipeData.name,
        description: recipeData.description || '',
        prepTime: recipeData.prepTime || 0,
        cookTime: recipeData.cookTime || 0,
        servings: recipeData.servings || 1,
        difficulty: recipeData.difficulty || 'FACILE',
        isPublic: recipeData.isPublic !== undefined ? recipeData.isPublic : false,
        ingredients: recipeData.ingredients?.map(ing => ({
          name: ing.name,
          quantity: ing.quantity,
          unit: ing.unit,
          category: ing.category || null,
          packagePrice: ing.packagePrice || null,
          packageQuantity: ing.packageQuantity || null,
          packageUnit: ing.packageUnit || ing.unit,
          calories: ing.calories || null,
          caloriesQuantity: ing.caloriesQuantity || null,
          caloriesUnit: ing.caloriesUnit || null
        })) || [],
        steps: recipeData.steps?.map((step, index) => ({
          description: step.description,
          time: step.time || 0
        })) || []
      };

      const data = await apiCall('/recipes', {
        method: 'POST',
        body: JSON.stringify(apiRecipeData),
      });

      // Ajouter la nouvelle recette à la liste locale
      const created = normalizeRecipe(data.recipe);
      setRecipes(prev => [...prev, created]);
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
      await apiCall(`/recipes/${id}`, {
        method: 'DELETE',
      });

      // Supprimer de la liste locale
      setRecipes(prev => prev.filter(recipe => recipe.id !== id));
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // Mettre à jour une recette
  const updateRecipe = async (id, recipeData) => {
    try {
      setError(null);
      
      // Transformer les données pour l'API
      const apiRecipeData = {
        name: recipeData.name,
        description: recipeData.description || '',
        prepTime: recipeData.prepTime || 0,
        cookTime: recipeData.cookTime || 0,
        servings: recipeData.servings || 1,
        difficulty: recipeData.difficulty || 'FACILE',
        isPublic: recipeData.isPublic !== undefined ? recipeData.isPublic : false,
        ingredients: recipeData.ingredients?.map(ing => ({
          name: ing.name,
          quantity: ing.quantity,
          unit: ing.unit,
          category: ing.category || null,
          packagePrice: ing.packagePrice || null,
          packageQuantity: ing.packageQuantity || null,
          packageUnit: ing.packageUnit || ing.unit,
          calories: ing.calories || null,
          caloriesQuantity: ing.caloriesQuantity || null,
          caloriesUnit: ing.caloriesUnit || null
        })) || [],
        steps: recipeData.steps?.map((step, index) => ({
          description: step.description,
          time: step.time || 0
        })) || []
      };

      const data = await apiCall(`/recipes/${id}`, {
        method: 'PUT',
        body: JSON.stringify(apiRecipeData),
      });

      // Mettre à jour dans la liste locale
      const updated = normalizeRecipe(data.recipe);
      setRecipes(prev => prev.map(recipe => 
        recipe.id === id ? updated : recipe
      ));
      return updated;
    } catch (err) {
      setError(err.message);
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
