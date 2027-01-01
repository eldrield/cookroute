import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useRecipes } from '../context/RecipeContext';
import { useI18n } from '../context/I18nContext';
import { useUserSync } from '../hooks/useUserSync';
import RecipeIngredients from '../components/RecipeIngredients';
import { useAuth } from '../context/AuthContext';
import ImportRecipe from '../components/ImportRecipe';

/** Recette venue de l'API → état du formulaire. */
const toFormRecipe = (r) => ({
  name: r.name ?? '',
  description: r.description ?? '',
  prepTime: r.prepTime ?? 0,
  cookTime: r.cookTime ?? 0,
  servings: r.servings ?? 1,
  difficulty: r.difficulty ?? 'FACILE',
  isPublic: !!r.isPublic,
  ingredients: (r.ingredients ?? []).map((ri) => ({
    ingredientId: ri.ingredientId ?? ri.ingredient?.id,
    name: ri.name ?? ri.ingredient?.name ?? '',
    category: ri.category ?? ri.ingredient?.category ?? null,
    quantity: Number(ri.quantity) || 0,
    unit: ri.unit,
    packagePrice: ri.packagePrice,
    packageQuantity: ri.packageQuantity,
    packageUnit: ri.packageUnit,
    calories: ri.calories,
    caloriesQuantity: ri.caloriesQuantity,
    caloriesUnit: ri.caloriesUnit,
  })),
  steps: (r.steps?.length ? r.steps : [{ description: '', time: 0 }]).map((step, i) => ({
    id: i + 1,
    description: step.description ?? '',
    time: step.time ?? step.timeMinutes ?? 0,
  })),
});

const AddRecipe = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const editId = id ? parseInt(id) : null;
  const { addRecipe, updateRecipe, getRecipe } = useRecipes();
  const { user } = useAuth();
  const { t } = useI18n();
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [loadState, setLoadState] = useState(editId ? 'loading' : 'ready'); // loading | ready | forbidden | missing
  const [imported, setImported] = useState(null); // { unmatched, guessed, sourceUrl } après un import par lien
  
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


  // Mode modification : on charge la recette depuis l'API (toujours à jour)
  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    getRecipe(editId)
      .then((r) => {
        if (cancelled) return;
        if (!user || (r.userId !== user.id && user.role !== 'ADMIN')) return setLoadState('forbidden');
        setRecipe(toFormRecipe(r));
        setLoadState('ready');
      })
      .catch(() => !cancelled && setLoadState('missing'));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, user?.id]);

  const applyDraft = (draft) => {
    const source = draft.sourceUrl ? `\n\nSource : ${draft.sourceUrl}` : '';
    const form = toFormRecipe({ ...draft, description: `${draft.description || ''}${source}`.trim().slice(0, 5000) });
    setRecipe((prev) => ({ ...form, difficulty: prev.difficulty, isPublic: prev.isPublic }));
    setImported({
      unmatched: draft.unmatched || [],
      guessed: (draft.ingredients || []).filter((i) => i.guessedQuantity).map((i) => i.name),
      sourceUrl: draft.sourceUrl,
    });
  };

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return navigate('/connexion');
    setSaving(true);
    setSubmitError(null);
    try {
      const saved = editId ? await updateRecipe(editId, recipe) : await addRecipe(recipe);
      navigate(`/recettes/${saved.id}`);
    } catch (err) {
      setSubmitError(err.message);
      setSaving(false);
    }
  };

  if (loadState !== 'ready') {
    const messages = {
      loading: 'Chargement de la recette…',
      forbidden: 'Vous ne pouvez modifier que vos propres recettes.',
      missing: 'Cette recette est introuvable.',
    };
    return (
      <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-16 text-center text-light-gray-600 dark:text-gray-300">
        <p className="mb-4">{messages[loadState]}</p>
        {loadState !== 'loading' && (
          <button type="button" onClick={() => navigate('/recettes')} className="text-light-blue-600 underline">
            Retour aux recettes
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 transition-colors">
          <h1 className="text-3xl font-bold text-light-gray-900 dark:text-white">
            {editId ? 'Modifier la recette' : 'Ajouter une nouvelle recette'}
          </h1>
          <p className="text-light-gray-600 dark:text-gray-300 mt-2">
            {editId
              ? 'Les changements s’appliquent aussi aux repas déjà planifiés avec cette recette.'
              : 'Créez une recette complète avec ingrédients, étapes et calcul des coûts'}
          </p>
          {!user && (
            <p className="mt-3 text-sm text-light-blue-800 dark:text-light-blue-200">
              Connectez-vous pour enregistrer une recette.
            </p>
          )}
        </div>

        {!editId && user && <ImportRecipe onDraft={applyDraft} />}

        {imported && (
          <div className="mb-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-gray-800 dark:text-amber-200">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold">Recette importée : vérifiez avant d’enregistrer.</p>
              <button type="button" onClick={() => setImported(null)} className="shrink-0 underline">
                Masquer
              </button>
            </div>
            {imported.unmatched.length > 0 && (
              <>
                <p className="mt-2">
                  Ces ingrédients ne sont pas dans votre catalogue. Ajoutez-les avec « Choisir un ingrédient » (ou créez-les dans Ingrédients) :
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {imported.unmatched.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </>
            )}
            {imported.guessed.length > 0 && (
              <p className="mt-2">Quantité à préciser (la recette n’en donnait pas) : {imported.guessed.join(', ')}.</p>
            )}
          </div>
        )}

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
                onClick={() => navigate(-1)}
                className="px-6 py-2 border border-light-gray-300 dark:border-gray-600 text-light-gray-700 dark:text-gray-300 rounded-md hover:bg-light-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-light-blue-600 text-white px-6 py-2 rounded-md hover:bg-light-blue-700 transition-colors font-semibold disabled:opacity-50"
              >
                {saving ? 'Enregistrement…' : editId ? 'Enregistrer les changements' : 'Enregistrer la recette'}
              </button>
            </div>
            {submitError && <p className="mt-3 text-right text-sm text-red-600">{submitError}</p>}
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddRecipe;
