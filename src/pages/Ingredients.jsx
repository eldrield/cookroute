import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useIngredients } from '../context/IngredientContext';
import { useAuth } from '../context/AuthContext';

const Ingredients = () => {
  const { ingredients, categories, loading, error, fetchIngredients, addIngredient, deleteIngredient } = useIngredients();
  const { isAuthenticated } = useAuth();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newIngredient, setNewIngredient] = useState({
    name: '',
    category: ''
  });

  // Filtrer les ingrédients localement
  const filteredIngredients = ingredients.filter(ingredient => {
    const matchesSearch = ingredient.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = !selectedCategory || ingredient.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Grouper par catégorie
  const groupedIngredients = filteredIngredients.reduce((acc, ingredient) => {
    const category = ingredient.category || 'Sans catégorie';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(ingredient);
    return acc;
  }, {});

  const handleAddIngredient = async (e) => {
    e.preventDefault();
    
    if (!newIngredient.name.trim()) return;

    try {
      await addIngredient({
        name: newIngredient.name.trim(),
        category: newIngredient.category || null
      });
      
      setNewIngredient({ name: '', category: '' });
      setShowAddForm(false);
    } catch (error) {
      console.error('Erreur lors de l\'ajout:', error);
    }
  };

  const handleDeleteIngredient = async (id, name) => {
    if (window.confirm(`Êtes-vous sûr de vouloir supprimer "${name}" ?`)) {
      try {
        await deleteIngredient(id);
      } catch (error) {
        console.error('Erreur lors de la suppression:', error);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-light-blue-600 mx-auto"></div>
          <p className="mt-4 text-light-gray-600 dark:text-gray-300">Chargement des ingrédients...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-light-gray-900 dark:text-white mb-2">
              Ingrédients
            </h1>
            <p className="text-light-gray-600 dark:text-gray-300">
              Découvrez tous les ingrédients disponibles pour vos recettes
            </p>
          </div>
          {isAuthenticated && (
            <Link
              to="/ajouter-ingredient"
              className="bg-light-blue-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-light-blue-700 transition-colors shadow-sm"
            >
              Ajouter un ingrédient
            </Link>
          )}
        </div>

        {/* Erreur */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </div>
        )}

        {/* Barre de recherche et filtres */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-light-gray-200 dark:border-gray-700 p-6 mb-8">
          <div className="flex flex-col md:flex-row gap-4 items-start md:items-end">
            {/* Recherche */}
            <div className="flex-1">
              <label htmlFor="search" className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                Rechercher un ingrédient
              </label>
              <input
                type="text"
                id="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Nom de l'ingrédient..."
                className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
              />
            </div>

            {/* Filtre par catégorie */}
            <div className="w-full md:w-48">
              <label htmlFor="category" className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                Catégorie
              </label>
              <select
                id="category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
              >
                <option value="">Toutes les catégories</option>
                {categories.map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </div>

            {/* Bouton d'ajout */}
            {isAuthenticated && (
              <button
                onClick={() => setShowAddForm(!showAddForm)}
                className="px-4 py-2 bg-light-blue-600 text-white rounded-md hover:bg-light-blue-700 focus:outline-none focus:ring-2 focus:ring-light-blue-500 transition-colors"
              >
                Ajouter un ingrédient
              </button>
            )}
          </div>

          {/* Formulaire d'ajout */}
          {showAddForm && isAuthenticated && (
            <form onSubmit={handleAddIngredient} className="mt-6 p-4 bg-light-gray-50 dark:bg-gray-700 rounded-md">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                  <input
                    type="text"
                    value={newIngredient.name}
                    onChange={(e) => setNewIngredient({ ...newIngredient, name: e.target.value })}
                    placeholder="Nom de l'ingrédient"
                    className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-800 text-light-gray-900 dark:text-white"
                    required
                  />
                </div>
                <div className="w-full md:w-48">
                  <select
                    value={newIngredient.category}
                    onChange={(e) => setNewIngredient({ ...newIngredient, category: e.target.value })}
                    className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-800 text-light-gray-900 dark:text-white"
                  >
                    <option value="">Sans catégorie</option>
                    {categories.map(category => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-colors"
                  >
                    Ajouter
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-colors"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Statistiques */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-light-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-light-blue-100 dark:bg-light-blue-900 rounded-full flex items-center justify-center">
                  <span className="text-light-blue-600 dark:text-light-blue-400 text-sm font-medium">
                    🥕
                  </span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-light-gray-600 dark:text-gray-300">Total ingrédients</p>
                <p className="text-2xl font-bold text-light-gray-900 dark:text-white">{ingredients.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-light-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                  <span className="text-green-600 dark:text-green-400 text-sm font-medium">
                    📂
                  </span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-light-gray-600 dark:text-gray-300">Catégories</p>
                <p className="text-2xl font-bold text-light-gray-900 dark:text-white">{categories.length}</p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-light-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-yellow-100 dark:bg-yellow-900 rounded-full flex items-center justify-center">
                  <span className="text-yellow-600 dark:text-yellow-400 text-sm font-medium">
                    🔍
                  </span>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-light-gray-600 dark:text-gray-300">Résultats</p>
                <p className="text-2xl font-bold text-light-gray-900 dark:text-white">{filteredIngredients.length}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Liste des ingrédients groupés par catégorie */}
        <div className="space-y-8">
          {Object.entries(groupedIngredients).map(([category, categoryIngredients]) => (
            <div key={category} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-light-gray-200 dark:border-gray-700">
              <div className="px-6 py-4 border-b border-light-gray-200 dark:border-gray-700">
                <h2 className="text-lg font-semibold text-light-gray-900 dark:text-white">
                  {category} ({categoryIngredients.length})
                </h2>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {categoryIngredients.map(ingredient => (
                    <div
                      key={ingredient.id}
                      className="flex items-center justify-between p-3 bg-light-gray-50 dark:bg-gray-700 rounded-md hover:bg-light-gray-100 dark:hover:bg-gray-600 transition-colors"
                    >
                      <span className="text-light-gray-900 dark:text-white font-medium">
                        {ingredient.name}
                      </span>
                      {isAuthenticated && (
                        <button
                          onClick={() => handleDeleteIngredient(ingredient.id, ingredient.name)}
                          className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 transition-colors"
                          title="Supprimer"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Message si aucun ingrédient */}
        {filteredIngredients.length === 0 && (
          <div className="text-center py-12">
            <div className="w-24 h-24 mx-auto mb-4 bg-light-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center">
              <span className="text-4xl">🥕</span>
            </div>
            <h3 className="text-lg font-medium text-light-gray-900 dark:text-white mb-2">
              Aucun ingrédient trouvé
            </h3>
            <p className="text-light-gray-600 dark:text-gray-300">
              {searchTerm || selectedCategory ? 'Essayez de modifier vos filtres de recherche.' : 'Commencez par ajouter des ingrédients.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Ingredients;
