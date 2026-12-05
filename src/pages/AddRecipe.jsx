import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRecipes } from '../context/RecipeContext';
import { useI18n } from '../context/I18nContext';
import { useUserSync } from '../hooks/useUserSync';
import RecipeIngredients from '../components/RecipeIngredients';

const AddRecipe = () => {
  const navigate = useNavigate();
  const { addRecipe } = useRecipes();
  const { t } = useI18n();
  
  // Synchroniser avec les préférences utilisateur
  useUserSync();
  
  const [recipe, setRecipe] = useState({
    name: '',
    description: '',
    prepTime: 0,
    cookTime: 0,
    servings: 1,
    difficulty: 'FACILE',
    isPublic: false,
    ingredients: [],
    steps: [
      { id: 1, description: '', time: 0 }
    ]
  });


  const handleInputChange = (field, value) => {
    setRecipe(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Gérer les changements d'ingrédients via le sélecteur
  const handleIngredientsChange = (newIngredients) => {
    setRecipe(prev => ({
      ...prev,
      ingredients: newIngredients
    }));
  };

  const handleStepChange = (id, field, value) => {
    setRecipe(prev => ({
      ...prev,
      steps: prev.steps.map(step =>
        step.id === id ? { ...step, [field]: value } : step
      )
    }));
  };


  const addStep = () => {
    const newId = Math.max(...recipe.steps.map(s => s.id)) + 1;
    setRecipe(prev => ({
      ...prev,
      steps: [...prev.steps, { id: newId, description: '', time: 0 }]
    }));
  };

  const removeStep = (id) => {
    if (recipe.steps.length > 1) {
      setRecipe(prev => ({
        ...prev,
        steps: prev.steps.filter(step => step.id !== id)
      }));
    }
  };


  const calculateTotalStepsTime = () => {
    return recipe.steps.reduce((total, step) => {
      return total + (step.time || 0);
    }, 0);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    addRecipe(recipe);
    navigate('/planification');
  };

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 transition-colors">
          <h1 className="text-3xl font-bold text-light-gray-900 dark:text-white">
            Ajouter une nouvelle recette
          </h1>
          <p className="text-light-gray-600 dark:text-gray-300 mt-2">
            Créez une recette complète avec ingrédients, étapes et calcul des coûts
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Bloc 1 - Informations générales */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-6">
              {t('recipes.basicInfo') || 'Informations générales'}
            </h2>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  {t('recipes.name') || 'Nom de la recette'} *
                </label>
                <input
                  type="text"
                  required
                  value={recipe.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  placeholder="Ex: Spaghetti Carbonara"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  {t('recipes.description') || 'Description'}
                </label>
                <textarea
                  value={recipe.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  placeholder="Décrivez votre recette..."
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Temps de préparation (minutes) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={recipe.prepTime}
                  onChange={(e) => handleInputChange('prepTime', parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Temps de cuisson (minutes) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={recipe.cookTime}
                  onChange={(e) => handleInputChange('cookTime', parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Nombre de portions *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={recipe.servings}
                  onChange={(e) => handleInputChange('servings', parseInt(e.target.value) || 1)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Difficulté *
                </label>
                <select
                  value={recipe.difficulty}
                  onChange={(e) => handleInputChange('difficulty', e.target.value)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                >
                  <option value="FACILE">Facile</option>
                  <option value="MOYEN">Moyen</option>
                  <option value="DIFFICILE">Difficile</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="isPublic"
                    checked={recipe.isPublic}
                    onChange={(e) => handleInputChange('isPublic', e.target.checked)}
                    className="h-4 w-4 text-light-blue-600 focus:ring-light-blue-500 border-light-gray-300 rounded"
                  />
                  <label htmlFor="isPublic" className="ml-2 block text-sm text-light-gray-900 dark:text-white">
                    Rendre cette recette publique (visible par tous les utilisateurs)
                  </label>
                </div>
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Temps total
                </label>
                <div className="px-3 py-2 bg-light-gray-50 dark:bg-gray-700 border border-light-gray-300 dark:border-gray-600 rounded-md text-light-gray-700 dark:text-gray-300">
                  {recipe.prepTime + recipe.cookTime} minutes
                </div>
              </div>
            </div>
          </div>

          {/* Bloc 2 - Ingrédients */}
          <RecipeIngredients
            ingredients={recipe.ingredients}
            onIngredientsChange={handleIngredientsChange}
          />

          {/* Bloc 3 - Étapes de préparation */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white">
                Étapes de préparation
              </h2>
              <button
                type="button"
                onClick={addStep}
                className="bg-light-blue-600 text-white px-4 py-2 rounded-md hover:bg-light-blue-700 transition-colors text-sm"
              >
                Ajouter une étape
              </button>
            </div>
            
            <div className="space-y-6">
              {recipe.steps.map((step, index) => (
                <div key={step.id} className="border border-light-gray-200 dark:border-gray-600 rounded-lg p-4 bg-white dark:bg-gray-700 transition-colors">
                  <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0 w-8 h-8 bg-light-blue-100 dark:bg-light-blue-900/30 text-light-blue-600 dark:text-light-blue-400 rounded-full flex items-center justify-center font-semibold text-sm">
                        {index + 1}
                      </div>
                      <h3 className="font-medium text-light-gray-800 dark:text-gray-200">
                        Étape {index + 1}
                      </h3>
                    </div>
                    {recipe.steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStep(step.id)}
                        className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 text-sm"
                      >
                        Supprimer
                      </button>
                    )}
                  </div>
                  
                  <div className="grid md:grid-cols-4 gap-4">
                    <div className="md:col-span-3">
                      <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-1">
                        Description *
                      </label>
                      <textarea
                        required
                        value={step.description}
                        onChange={(e) => handleStepChange(step.id, 'description', e.target.value)}
                        className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 text-sm bg-white dark:bg-gray-600 text-light-gray-900 dark:text-white"
                        rows="3"
                        placeholder={`Décrivez l'étape ${index + 1}...`}
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-1">
                        Temps (min)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={step.time}
                        onChange={(e) => handleStepChange(step.id, 'time', parseInt(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 text-sm bg-white dark:bg-gray-600 text-light-gray-900 dark:text-white"
                        placeholder="0"
                      />
                      <p className="text-xs text-light-gray-500 dark:text-gray-400 mt-1">
                        Temps estimé pour cette étape
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            
            {/* Temps total des étapes */}
            {recipe.steps.some(step => step.time > 0) && (
              <div className="border-t border-light-gray-200 dark:border-gray-600 pt-4 mt-6">
                <div className="text-right">
                  <span className="text-lg font-semibold text-light-gray-900 dark:text-white">
                    Temps total des étapes: {calculateTotalStepsTime()} min
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Bouton d'enregistrement */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <div className="flex flex-col sm:flex-row gap-4 justify-end">
              <button
                type="button"
                onClick={() => navigate('/planification')}
                className="px-6 py-2 border border-light-gray-300 dark:border-gray-600 text-light-gray-700 dark:text-gray-300 rounded-md hover:bg-light-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="bg-light-blue-600 text-white px-6 py-2 rounded-md hover:bg-light-blue-700 transition-colors font-semibold"
              >
                Enregistrer la recette
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddRecipe;
