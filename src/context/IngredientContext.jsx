import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch as ingredientApiCall } from '../lib/api';

const IngredientContext = createContext();



export const useIngredients = () => {
  const context = useContext(IngredientContext);
  if (!context) {
    throw new Error('useIngredients must be used within an IngredientProvider');
  }
  return context;
};

export const IngredientProvider = ({ children }) => {
  const [ingredients, setIngredients] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Charger les ingrédients depuis l'API
  const fetchIngredients = async (filters = {}) => {
    try {
      setLoading(true);
      setError(null);
      
      // Construire l'URL avec les filtres
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      if (filters.category) params.append('category', filters.category);
      if (filters.page) params.append('page', filters.page);
      if (filters.limit) params.append('limit', filters.limit);
      
      const endpoint = `/ingredients${params.toString() ? `?${params.toString()}` : ''}`;
      const data = await ingredientApiCall(endpoint);
      setIngredients(data.ingredients || []);
      
      return data;
    } catch (err) {
      setError(err.message);
      console.error('Erreur lors du chargement des ingrédients:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Charger les catégories d'ingrédients
  const fetchCategories = async () => {
    try {
      const data = await ingredientApiCall('/ingredients/categories/list');
      setCategories(data.categories || []);
      return data.categories;
    } catch (err) {
      console.error('Erreur lors du chargement des catégories:', err);
      return [];
    }
  };

  // Ajouter un nouvel ingrédient
  const addIngredient = async (ingredientData) => {
    try {
      setError(null);
      
      const data = await ingredientApiCall('/ingredients', {
        method: 'POST',
        body: JSON.stringify(ingredientData),
      });

      // Recharger la liste des ingrédients
      await fetchIngredients();
      
      return data.ingredient;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // Mettre à jour un ingrédient
  const updateIngredient = async (id, ingredientData) => {
    try {
      setError(null);
      
      const data = await ingredientApiCall(`/ingredients/${id}`, {
        method: 'PUT',
        body: JSON.stringify(ingredientData),
      });

      // Recharger la liste des ingrédients
      await fetchIngredients();
      
      return data.ingredient;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // Supprimer un ingrédient
  const deleteIngredient = async (id) => {
    try {
      setError(null);
      
      await ingredientApiCall(`/ingredients/${id}`, {
        method: 'DELETE',
      });

      // Retirer l'ingrédient de la liste locale
      setIngredients(prev => prev.filter(ingredient => ingredient.id !== id));
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  // Rechercher des ingrédients
  const searchIngredients = async (searchTerm) => {
    return fetchIngredients({ search: searchTerm });
  };

  // Charger les ingrédients au montage du composant
  useEffect(() => {
    fetchIngredients();
    fetchCategories();
  }, []);

  const value = {
    ingredients,
    categories,
    loading,
    error,
    fetchIngredients,
    fetchCategories,
    addIngredient,
    updateIngredient,
    deleteIngredient,
    searchIngredients
  };

  return (
    <IngredientContext.Provider value={value}>
      {children}
    </IngredientContext.Provider>
  );
};
