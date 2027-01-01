import { useState } from 'react';
import IngredientModal from './IngredientModal';

const RecipeIngredients = ({ ingredients = [], onIngredientsChange }) => {
  const [showModal, setShowModal] = useState(false);

  const units = [
    'pièce', 'g', 'kg', 'ml', 'l', 'cl', 'cuillère à soupe', 'cuillère à café', 
    'tasse', 'verre', 'pincée', 'gousse', 'tranche', 'botte', 'bouquet'
  ];

  // Ajouter un ingrédient sélectionné
  const handleSelectIngredient = (ingredient) => {
    // Vérifier si l'ingrédient n'est pas déjà dans la liste
    const exists = ingredients.some(item => item.ingredientId === ingredient.id);
    if (exists) return;

    const newIngredient = {
      ingredientId: ingredient.id,
      name: ingredient.name,
      // Par défaut, l'unité du prix catalogue : le coût se calcule sans rien changer
      quantity: ['g', 'ml'].includes(ingredient.baseUnit) ? 100 : 1,
      unit: ingredient.baseUnit && units.includes(ingredient.baseUnit) ? ingredient.baseUnit : 'pièce',
      category: ingredient.category
    };

    onIngredientsChange([...ingredients, newIngredient]);
    setShowModal(false);
  };

  // Supprimer un ingrédient
  const handleRemoveIngredient = (ingredientId) => {
    const newIngredients = ingredients.filter(item => item.ingredientId !== ingredientId);
    onIngredientsChange(newIngredients);
  };

  // Mettre à jour la quantité ou l'unité d'un ingrédient
  const handleUpdateIngredient = (ingredientId, field, value) => {
    const newIngredients = ingredients.map(item => {
      if (item.ingredientId === ingredientId) {
        return { ...item, [field]: value };
      }
      return item;
    });
    onIngredientsChange(newIngredients);
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-light-gray-200 dark:border-gray-700 p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white">
          Ingrédients
        </h2>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="bg-light-blue-600 text-white px-4 py-2 rounded-md hover:bg-light-blue-700 transition-colors text-sm"
        >
          Choisir un ingrédient
        </button>
      </div>

      {/* Liste des ingrédients sélectionnés */}
      {ingredients.length > 0 ? (
        <div className="space-y-4 mb-6">
          {ingredients.map((ingredient, index) => (
            <div key={ingredient.ingredientId} className="border border-light-gray-200 dark:border-gray-600 rounded-lg p-4 bg-light-gray-50 dark:bg-gray-700">
              <div className="flex justify-between items-start mb-3">
                <h3 className="font-medium text-light-gray-900 dark:text-white">
                  {ingredient.name}
                </h3>
                <button
                  type="button"
                  onClick={() => handleRemoveIngredient(ingredient.ingredientId)}
                  className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 text-sm"
                >
                  Supprimer
                </button>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-1">
                    Quantité *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={ingredient.quantity}
                    onChange={(e) => handleUpdateIngredient(ingredient.ingredientId, 'quantity', parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 text-sm bg-white dark:bg-gray-600 text-light-gray-900 dark:text-white"
                    placeholder="1"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-1">
                    Unité *
                  </label>
                  <select
                    value={ingredient.unit}
                    onChange={(e) => handleUpdateIngredient(ingredient.ingredientId, 'unit', e.target.value)}
                    className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 text-sm bg-white dark:bg-gray-600 text-light-gray-900 dark:text-white"
                  >
                    {units.map(unit => (
                      <option key={unit} value={unit}>{unit}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-8 mb-6">
          <div className="w-16 h-16 mx-auto mb-4 bg-light-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
            <span className="text-2xl">🥕</span>
          </div>
          <p className="text-light-gray-600 dark:text-gray-300">
            Aucun ingrédient sélectionné. Cliquez sur "Choisir un ingrédient" pour commencer.
          </p>
        </div>
      )}

      {/* Tableau récapitulatif des ingrédients sélectionnés */}
      {ingredients.length > 0 && (
        <div className="bg-light-blue-50 dark:bg-light-blue-900/20 rounded-md p-4">
          <h4 className="text-sm font-medium text-light-blue-900 dark:text-light-blue-300 mb-3">
            Récapitulatif des ingrédients ({ingredients.length})
          </h4>
          <div className="space-y-2">
            {ingredients.map(ingredient => (
              <div key={ingredient.ingredientId} className="flex justify-between items-center text-sm">
                <span className="text-light-blue-800 dark:text-light-blue-200">
                  {ingredient.name}
                </span>
                <span className="text-light-blue-700 dark:text-light-blue-300 font-medium">
                  {ingredient.quantity} {ingredient.unit}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bouton pour ajouter un autre ingrédient */}
      {ingredients.length > 0 && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="text-light-blue-600 dark:text-light-blue-400 hover:text-light-blue-800 dark:hover:text-light-blue-300 text-sm font-medium"
          >
            + Ajouter un autre ingrédient
          </button>
        </div>
      )}

      {/* Modal de sélection */}
      <IngredientModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSelectIngredient={handleSelectIngredient}
        selectedIngredients={ingredients}
      />
    </div>
  );
};

export default RecipeIngredients;
