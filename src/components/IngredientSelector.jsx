import { useState, useEffect } from 'react';
import { useIngredients } from '../context/IngredientContext';
import { useI18n } from '../context/I18nContext';

const IngredientSelector = ({ 
  selectedIngredients = [], 
  onIngredientsChange, 
  showQuantities = true,
  title = "Sélectionner des ingrédients" 
}) => {
  const { ingredients, categories, loading, fetchIngredients, addIngredient } = useIngredients();
  const { t } = useI18n();
  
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
    const category = ingredient.category || t('ingredients.categories.other') || 'Sans catégorie';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(ingredient);
    return acc;
  }, {});

  // Vérifier si un ingrédient est sélectionné
  const isSelected = (ingredientId) => {
    return selectedIngredients.some(item => item.ingredientId === ingredientId || item.id === ingredientId);
  };

  // Obtenir les détails d'un ingrédient sélectionné
  const getSelectedIngredient = (ingredientId) => {
    return selectedIngredients.find(item => item.ingredientId === ingredientId || item.id === ingredientId);
  };

  // Gérer la sélection/désélection d'un ingrédient
  const handleIngredientToggle = (ingredient) => {
    const isCurrentlySelected = isSelected(ingredient.id);
    
    if (isCurrentlySelected) {
      // Désélectionner
      const newSelection = selectedIngredients.filter(
        item => item.ingredientId !== ingredient.id && item.id !== ingredient.id
      );
      onIngredientsChange(newSelection);
    } else {
      // Sélectionner avec valeurs par défaut
      const newIngredient = {
        ingredientId: ingredient.id,
        name: ingredient.name,
        quantity: 1,
        unit: 'pièce',
        category: ingredient.category
      };
      onIngredientsChange([...selectedIngredients, newIngredient]);
    }
  };

  // Mettre à jour la quantité d'un ingrédient
  const handleQuantityChange = (ingredientId, field, value) => {
    const newSelection = selectedIngredients.map(item => {
      if (item.ingredientId === ingredientId || item.id === ingredientId) {
        return { ...item, [field]: value };
      }
      return item;
    });
    onIngredientsChange(newSelection);
  };

  // Ajouter un nouvel ingrédient
  const handleAddIngredient = async (e) => {
    if (e) e.preventDefault();
    
    if (!newIngredient.name.trim()) return;

    try {
      const addedIngredient = await addIngredient({
        name: newIngredient.name.trim(),
        category: newIngredient.category || null
      });
      
      // Sélectionner automatiquement le nouvel ingrédient
      const newSelection = {
        ingredientId: addedIngredient.id,
        name: addedIngredient.name,
        quantity: 1,
        unit: 'pièce',
        category: addedIngredient.category
      };
      onIngredientsChange([...selectedIngredients, newSelection]);
      
      setNewIngredient({ name: '', category: '' });
      setShowAddForm(false);
    } catch (error) {
      console.error('Erreur lors de l\'ajout:', error);
    }
  };

  const units = [
    'pièce', 'g', 'kg', 'ml', 'l', 'cl', 'cuillère à soupe', 'cuillère à café', 
    'tasse', 'verre', 'pincée', 'gousse', 'tranche', 'botte', 'bouquet'
  ];

  if (loading) {
    return (
      <div className="p-6 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-light-blue-600 mx-auto"></div>
        <p className="mt-2 text-light-gray-600 dark:text-gray-300">{t('common.loading') || 'Chargement des ingrédients...'}</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-light-gray-200 dark:border-gray-700">
      {/* Header */}
      <div className="px-6 py-4 border-b border-light-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-semibold text-light-gray-900 dark:text-white">
          {title}
        </h3>
        <p className="text-sm text-light-gray-600 dark:text-gray-300 mt-1">
          {selectedIngredients.length} {t('ingredients.selected', { count: selectedIngredients.length }) || `ingrédient${selectedIngredients.length !== 1 ? 's' : ''} sélectionné${selectedIngredients.length !== 1 ? 's' : ''}`}
        </p>
      </div>

      <div className="p-6">
        {/* Barre de recherche et filtres */}
        <div className="mb-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Recherche */}
            <div className="flex-1">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('ingredients.searchIngredient') || 'Rechercher un ingrédient...'}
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
                <option value="">{t('ingredients.allCategories') || 'Toutes les catégories'}</option>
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
              + {t('ingredients.newIngredient') || 'Nouvel ingrédient'}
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
                    placeholder={t('ingredients.ingredientName') || 'Nom de l\'ingrédient'}
                    className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-800 text-light-gray-900 dark:text-white"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddIngredient(e);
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
                    <option value="">{t('ingredients.noCategory') || 'Sans catégorie'}</option>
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
                    {t('common.add') || 'Ajouter'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-colors"
                  >
                    {t('common.cancel') || 'Annuler'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Ingrédients sélectionnés */}
        {selectedIngredients.length > 0 && showQuantities && (
          <div className="mb-6 p-4 bg-light-blue-50 dark:bg-light-blue-900/20 rounded-md">
            <h4 className="text-sm font-medium text-light-blue-900 dark:text-light-blue-300 mb-3">
              {t('ingredients.selectedIngredients') || 'Ingrédients sélectionnés'}
            </h4>
            <div className="space-y-3">
              {selectedIngredients.map(item => (
                <div key={item.ingredientId || item.id} className="flex items-center gap-3">
                  <span className="flex-1 text-sm text-light-gray-900 dark:text-white">
                    {item.name}
                  </span>
                  <input
                    type="number"
                    value={item.quantity}
                    onChange={(e) => handleQuantityChange(item.ingredientId || item.id, 'quantity', parseFloat(e.target.value) || 0)}
                    className="w-20 px-2 py-1 text-sm border border-light-gray-300 dark:border-gray-600 rounded focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                    min="0"
                    step="0.1"
                  />
                  <select
                    value={item.unit}
                    onChange={(e) => handleQuantityChange(item.ingredientId || item.id, 'unit', e.target.value)}
                    className="w-32 px-2 py-1 text-sm border border-light-gray-300 dark:border-gray-600 rounded focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  >
                    {units.map(unit => (
                      <option key={unit} value={unit}>{unit}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => handleIngredientToggle({ id: item.ingredientId || item.id })}
                    className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Liste des ingrédients par catégorie */}
        <div className="space-y-6 max-h-96 overflow-y-auto">
          {Object.entries(groupedIngredients).map(([category, categoryIngredients]) => (
            <div key={category}>
              <h4 className="text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-3">
                {category} ({categoryIngredients.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {categoryIngredients.map(ingredient => {
                  const selected = isSelected(ingredient.id);
                  return (
                    <button
                      key={ingredient.id}
                      onClick={() => handleIngredientToggle(ingredient)}
                      className={`p-3 text-left rounded-md border transition-colors ${
                        selected
                          ? 'bg-light-blue-50 dark:bg-light-blue-900/20 border-light-blue-200 dark:border-light-blue-800 text-light-blue-900 dark:text-light-blue-300'
                          : 'bg-light-gray-50 dark:bg-gray-700 border-light-gray-200 dark:border-gray-600 text-light-gray-900 dark:text-white hover:bg-light-gray-100 dark:hover:bg-gray-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{ingredient.name}</span>
                        {selected && (
                          <svg className="w-4 h-4 text-light-blue-600 dark:text-light-blue-400" fill="currentColor" viewBox="0 0 20 20">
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
        </div>

        {/* Message si aucun ingrédient */}
        {filteredIngredients.length === 0 && (
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 bg-light-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
              <span className="text-2xl">🥕</span>
            </div>
            <h4 className="text-lg font-medium text-light-gray-900 dark:text-white mb-2">
              {t('ingredients.noIngredientsFound') || 'Aucun ingrédient trouvé'}
            </h4>
            <p className="text-light-gray-600 dark:text-gray-300">
              {t('ingredients.tryModifyingCriteria') || 'Essayez de modifier vos critères de recherche ou ajoutez un nouvel ingrédient.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default IngredientSelector;
