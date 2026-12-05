import { useState, useEffect } from 'react';
import { useIngredients } from '../context/IngredientContext';

const IngredientModal = ({ isOpen, onClose, onSelectIngredient, selectedIngredients = [] }) => {
  const { ingredients, categories, loading, addIngredient } = useIngredients();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newIngredient, setNewIngredient] = useState({ name: '', category: '' });

  // Filtrer les ingrédients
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

  // Vérifier si un ingrédient est déjà sélectionné
  const isSelected = (ingredientId) => {
    return selectedIngredients.some(item => item.ingredientId === ingredientId || item.id === ingredientId);
  };

  // Ajouter un nouvel ingrédient
  const handleAddIngredient = async () => {
    if (!newIngredient.name.trim()) return;

    try {
      const addedIngredient = await addIngredient({
        name: newIngredient.name.trim(),
        category: newIngredient.category || null
      });
      
      setNewIngredient({ name: '', category: '' });
      setShowAddForm(false);
      
      // Sélectionner automatiquement le nouvel ingrédient
      onSelectIngredient(addedIngredient);
    } catch (error) {
      console.error('Erreur lors de l\'ajout:', error);
    }
  };

  // Fermer la modale
  const handleClose = () => {
    setSearchTerm('');
    setSelectedCategory('');
    setShowAddForm(false);
    setNewIngredient({ name: '', category: '' });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-4xl w-full max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-light-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white">
            Choisir un ingrédient
          </h2>
          <button
            onClick={handleClose}
            className="text-light-gray-400 hover:text-light-gray-600 dark:hover:text-gray-300"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(80vh-120px)]">
          {/* Barre de recherche et filtres */}
          <div className="mb-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              {/* Recherche */}
              <div className="flex-1">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Rechercher un ingrédient..."
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                />
              </div>

              {/* Filtre par catégorie */}
              <div className="w-full sm:w-48">
                <select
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
              <button
                onClick={() => setShowAddForm(!showAddForm)}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-colors whitespace-nowrap"
              >
                + Nouvel ingrédient
              </button>
            </div>

            {/* Formulaire d'ajout */}
            {showAddForm && (
              <div className="p-4 bg-light-gray-50 dark:bg-gray-700 rounded-md">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <input
                      type="text"
                      value={newIngredient.name}
                      onChange={(e) => setNewIngredient({ ...newIngredient, name: e.target.value })}
                      placeholder="Nom de l'ingrédient"
                      className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-800 text-light-gray-900 dark:text-white"
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddIngredient();
                        }
                      }}
                    />
                  </div>
                  <div className="w-full sm:w-48">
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
                      type="button"
                      onClick={handleAddIngredient}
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
              </div>
            )}
          </div>

          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-light-blue-600 mx-auto"></div>
              <p className="mt-2 text-light-gray-600 dark:text-gray-300">Chargement des ingrédients...</p>
            </div>
          ) : (
            /* Liste des ingrédients par catégorie */
            <div className="space-y-6">
              {Object.entries(groupedIngredients).map(([category, categoryIngredients]) => (
                <div key={category}>
                  <h4 className="text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-3">
                    {category} ({categoryIngredients.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {categoryIngredients.map(ingredient => {
                      const selected = isSelected(ingredient.id);
                      return (
                        <button
                          key={ingredient.id}
                          onClick={() => onSelectIngredient(ingredient)}
                          disabled={selected}
                          className={`p-3 text-left rounded-md border transition-colors ${
                            selected
                              ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-900 dark:text-green-300 cursor-not-allowed'
                              : 'bg-light-gray-50 dark:bg-gray-700 border-light-gray-200 dark:border-gray-600 text-light-gray-900 dark:text-white hover:bg-light-gray-100 dark:hover:bg-gray-600'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{ingredient.name}</span>
                            {selected && (
                              <svg className="w-4 h-4 text-green-600 dark:text-green-400" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Message si aucun ingrédient */}
              {filteredIngredients.length === 0 && (
                <div className="text-center py-8">
                  <div className="w-16 h-16 mx-auto mb-4 bg-light-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
                    <span className="text-2xl">🥕</span>
                  </div>
                  <h4 className="text-lg font-medium text-light-gray-900 dark:text-white mb-2">
                    Aucun ingrédient trouvé
                  </h4>
                  <p className="text-light-gray-600 dark:text-gray-300">
                    Essayez de modifier vos critères de recherche ou ajoutez un nouvel ingrédient.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-6 border-t border-light-gray-200 dark:border-gray-700">
          <button
            onClick={handleClose}
            className="px-4 py-2 text-light-gray-700 dark:text-gray-300 hover:bg-light-gray-100 dark:hover:bg-gray-700 rounded-md transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};

export default IngredientModal;
