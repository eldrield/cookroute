import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useIngredients } from '../context/IngredientContext';
import { useI18n } from '../context/I18nContext';
import { useCountry } from '../context/CountryContext';
import { useUserSync } from '../hooks/useUserSync';
import CurrencyIndicator from '../components/CurrencyIndicator';

const AddIngredient = () => {
  const navigate = useNavigate();
  const { addIngredient } = useIngredients();
  const { t, formatPrice, currency, currencySymbol } = useI18n();
  const { stores, getPriorityStores, country } = useCountry();
  
  // Synchroniser avec les préférences utilisateur
  useUserSync();
  
  const [loading, setLoading] = useState(false);
  const [ingredient, setIngredient] = useState({
    name: '',
    category: '',
    description: '',
    basePrice: '',
    baseQuantity: '',
    baseUnit: 'g',
    calories: '',
    caloriesQuantity: '',
    caloriesUnit: 'g'
  });
  
  const [storePrices, setStorePrices] = useState([]);
  const [storeSearchTerm, setStoreSearchTerm] = useState('');
  const [showStoreSuggestions, setShowStoreSuggestions] = useState(false);


  // Catégories traduites
  const categories = [
    { key: 'vegetables', name: t('ingredients.categories.vegetables') || 'Légumes' },
    { key: 'fruits', name: t('ingredients.categories.fruits') || 'Fruits' },
    { key: 'dairy', name: t('ingredients.categories.dairy') || 'Produits laitiers' },
    { key: 'meat', name: t('ingredients.categories.meat') || 'Viandes' },
    { key: 'seafood', name: t('ingredients.categories.seafood') || 'Poissons et fruits de mer' },
    { key: 'grains', name: t('ingredients.categories.grains') || 'Céréales et légumineuses' },
    { key: 'spices', name: t('ingredients.categories.spices') || 'Épices et condiments' },
    { key: 'oils', name: t('ingredients.categories.oils') || 'Huiles et matières grasses' },
    { key: 'pastry', name: t('ingredients.categories.pastry') || 'Pâtisserie et desserts' },
    { key: 'beverages', name: t('ingredients.categories.beverages') || 'Boissons' },
    { key: 'canned', name: t('ingredients.categories.canned') || 'Conserves' },
    { key: 'frozen', name: t('ingredients.categories.frozen') || 'Surgelés' },
    { key: 'hygiene', name: t('ingredients.categories.hygiene') || 'Produits d\'hygiène' },
    { key: 'other', name: t('ingredients.categories.other') || 'Autres' }
  ];

  // Unités disponibles
  const units = [
    'g', 'kg', 'ml', 'l', 'cl', 'pièce', 'unité', 'paquet', 'boîte', 'bouteille',
    'cuillère à soupe', 'cuillère à café', 'tasse', 'verre', 'tranche', 'gousse',
    'botte', 'bouquet', 'brin', 'feuille'
  ];

  // Les magasins sont maintenant chargés via le CountryContext

  const handleInputChange = (field, value) => {
    setIngredient(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleStorePriceChange = (storeId, field, value) => {
    setStorePrices(prev => prev.map(price => 
      price.storeId === storeId 
        ? { ...price, [field]: value }
        : price
    ));
  };

  const addStorePrice = (storeId) => {
    const store = stores.find(s => s.id === storeId);
    if (store && !storePrices.find(sp => sp.storeId === storeId)) {
      setStorePrices(prev => [...prev, {
        storeId: store.id,
        storeName: store.name,
        price: '',
        quantity: '',
        unit: 'g'
      }]);
    }
  };

  const removeStorePrice = (storeId) => {
    setStorePrices(prev => prev.filter(price => price.storeId !== storeId));
  };

  const getAvailableStores = () => {
    return stores.filter(store => !storePrices.find(sp => sp.storeId === store.id));
  };

  const getQuickSelectStores = () => {
    const availableStores = getAvailableStores();
    const priorityStores = getPriorityStores();
    
    // Filtrer les magasins prioritaires disponibles (non encore ajoutés)
    return priorityStores.filter(store => 
      !storePrices.find(sp => sp.storeId === store.id)
    );
  };

  const getFilteredStores = () => {
    if (!storeSearchTerm) return getAvailableStores();
    // Chercher dans TOUS les magasins, pas seulement les disponibles
    return stores.filter(store => 
      store.name.toLowerCase().includes(storeSearchTerm.toLowerCase()) &&
      !storePrices.find(sp => sp.storeId === store.id) // Exclure ceux déjà ajoutés
    );
  };

  const handleStoreSearch = (value) => {
    setStoreSearchTerm(value);
    setShowStoreSuggestions(value.length > 0 && getFilteredStores().length > 0);
  };

  const selectStoreFromSearch = (store) => {
    addStorePrice(store.id);
    setStoreSearchTerm('');
    setShowStoreSuggestions(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Filtrer les prix des magasins qui ont des valeurs
      const validPrices = storePrices.filter(price => 
        price.price && price.quantity && price.unit
      );

      const ingredientData = {
        ...ingredient,
        prices: validPrices.map(price => ({
          storeId: price.storeId,
          price: parseFloat(price.price),
          quantity: parseFloat(price.quantity),
          unit: price.unit
        }))
      };

      await addIngredient(ingredientData);
      navigate('/ingredients');
    } catch (error) {
      console.error('Erreur lors de l\'ajout de l\'ingrédient:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* En-tête */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-light-gray-900 dark:text-white">
                {t('ingredients.addIngredient') || 'Ajouter un ingrédient'}
              </h1>
              <p className="text-light-gray-600 dark:text-gray-300 mt-2">
                {t('ingredients.addDescription') || 'Créez un nouvel ingrédient avec toutes ses informations détaillées'}
              </p>
              <div className="mt-3">
                <CurrencyIndicator />
              </div>
            </div>
            <button
              onClick={() => navigate('/ingredients')}
              className="text-light-gray-600 dark:text-gray-300 hover:text-light-gray-800 dark:hover:text-white"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Informations de base */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-6">
              Informations de base
            </h2>
            
            <div className="grid md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Nom de l'ingrédient *
                </label>
                <input
                  type="text"
                  required
                  value={ingredient.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  placeholder="Ex: Tomates cerises"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Catégorie *
                </label>
                <select
                  required
                  value={ingredient.category}
                  onChange={(e) => handleInputChange('category', e.target.value)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                >
                  <option value="">{t('ingredients.selectCategory') || 'Sélectionner une catégorie'}</option>
                  {categories.map(category => (
                    <option key={category.key} value={category.key}>{category.name}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Description
                </label>
                <textarea
                  value={ingredient.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  placeholder="Description de l'ingrédient..."
                />
              </div>
            </div>
          </div>

          {/* Prix de base */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-6">
              Prix de référence
            </h2>
            
            <div className="grid md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  {t('ingredients.basePrice')} ({currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={ingredient.basePrice}
                  onChange={(e) => handleInputChange('basePrice', e.target.value)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  placeholder="3.99"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Quantité
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={ingredient.baseQuantity}
                  onChange={(e) => handleInputChange('baseQuantity', e.target.value)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  placeholder="500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Unité
                </label>
                <select
                  value={ingredient.baseUnit}
                  onChange={(e) => handleInputChange('baseUnit', e.target.value)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                >
                  {units.map(unit => (
                    <option key={unit} value={unit}>{unit}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Informations nutritionnelles */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-6">
              Informations nutritionnelles
            </h2>
            
            <div className="grid md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Calories (kcal)
                </label>
                <input
                  type="number"
                  min="0"
                  value={ingredient.calories}
                  onChange={(e) => handleInputChange('calories', e.target.value)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  placeholder="25"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Pour quelle quantité
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={ingredient.caloriesQuantity}
                  onChange={(e) => handleInputChange('caloriesQuantity', e.target.value)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  placeholder="100"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-2">
                  Unité
                </label>
                <select
                  value={ingredient.caloriesUnit}
                  onChange={(e) => handleInputChange('caloriesUnit', e.target.value)}
                  className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                >
                  {units.map(unit => (
                    <option key={unit} value={unit}>{unit}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Prix par magasin */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white">
                  Prix par magasin
                </h2>
                <p className="text-sm text-light-gray-600 dark:text-gray-300 mt-1">
                  Renseignez les prix dans les différents magasins (optionnel)
                </p>
                <p className="text-xs text-light-blue-600 dark:text-light-blue-400 mt-1">
                  💡 Tapez le nom d'un magasin pour le rechercher dans toute la base de données
                </p>
              </div>
              
              {/* Recherche de magasin avec autocomplétion */}
              <div className="relative">
                <div className="flex items-center gap-2">
                  {/* Input de recherche - toujours disponible */}
                  <div className="relative">
                    <input
                      type="text"
                      value={storeSearchTerm}
                      onChange={(e) => handleStoreSearch(e.target.value)}
                      onFocus={() => setShowStoreSuggestions(storeSearchTerm.length > 0 && getFilteredStores().length > 0)}
                      onBlur={() => setTimeout(() => setShowStoreSuggestions(false), 200)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const filtered = getFilteredStores();
                          if (filtered.length > 0) {
                            selectStoreFromSearch(filtered[0]);
                          }
                        }
                      }}
                      placeholder={getAvailableStores().length === 0 
                        ? t('ingredients.searchPlaceholder')
                        : t('ingredients.searchStore')
                      }
                      className="w-64 px-3 py-2 pr-8 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 text-sm bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                    />
                    
                    {/* Icône de recherche */}
                    <div className="absolute right-2 top-1/2 transform -translate-y-1/2 text-light-gray-400 dark:text-gray-500">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    
                    {/* Indicateur de résultats */}
                    {storeSearchTerm && (
                      <div className="absolute -bottom-5 left-0 text-xs text-light-gray-500 dark:text-gray-400">
                        {getFilteredStores().length} résultat{getFilteredStores().length !== 1 ? 's' : ''} trouvé{getFilteredStores().length !== 1 ? 's' : ''}
                      </div>
                    )}
                    
                    {/* Suggestions dropdown */}
                    {showStoreSuggestions && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-700 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-lg z-10 max-h-48 overflow-y-auto">
                        {getFilteredStores().map(store => (
                          <button
                            key={store.id}
                            type="button"
                            onClick={() => selectStoreFromSearch(store)}
                            className="w-full text-left px-3 py-2 hover:bg-light-gray-100 dark:hover:bg-gray-600 text-sm text-light-gray-900 dark:text-white border-b border-light-gray-100 dark:border-gray-600 last:border-b-0"
                          >
                            <div className="font-medium">{store.name}</div>
                            {store.description && (
                              <div className="text-xs text-light-gray-500 dark:text-gray-400">{store.description}</div>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Dropdown de sélection rapide - magasins prioritaires */}
                  {getQuickSelectStores().length > 0 && (
                    <select
                      id="storeSelect"
                      className="px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 text-sm bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                      defaultValue=""
                    >
                      <option value="">Sélection rapide</option>
                      {getQuickSelectStores().map(store => (
                        <option key={store.id} value={store.id}>
                          {store.displayName ? store.displayName.split(' - ')[0] : store.name}
                        </option>
                      ))}
                    </select>
                  )}
                  
                  <button
                    type="button"
                    onClick={() => {
                      // Priorité 1: Si il y a un terme de recherche, utiliser le premier résultat
                      if (storeSearchTerm && getFilteredStores().length > 0) {
                        selectStoreFromSearch(getFilteredStores()[0]);
                      }
                      // Priorité 2: Si il y a une sélection dans le dropdown
                      else if (getQuickSelectStores().length > 0) {
                        const select = document.getElementById('storeSelect');
                        const storeId = parseInt(select.value);
                        if (storeId) {
                          addStorePrice(storeId);
                          select.value = '';
                        }
                      }
                    }}
                    disabled={!storeSearchTerm && getQuickSelectStores().length === 0}
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-colors text-sm whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    + Ajouter magasin
                  </button>
                </div>
              </div>
            </div>
            
            {storePrices.length === 0 ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 mx-auto mb-4 bg-light-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
                  <span className="text-2xl">🏪</span>
                </div>
                <p className="text-light-gray-600 dark:text-gray-300 mb-4">
                  Aucun magasin sélectionné. Choisissez des magasins pour comparer les prix.
                </p>
                {getQuickSelectStores().length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const firstStore = getQuickSelectStores()[0];
                      if (firstStore) {
                        addStorePrice(firstStore.id);
                      }
                    }}
                    className="px-4 py-2 bg-light-blue-600 text-white rounded-md hover:bg-light-blue-700 focus:outline-none focus:ring-2 focus:ring-light-blue-500 transition-colors text-sm"
                  >
                    Ajouter {getQuickSelectStores()[0]?.displayName?.split(' - ')[0] || getQuickSelectStores()[0]?.name || 'un magasin'}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {storePrices.map((storePrice) => (
                  <div key={storePrice.storeId} className="border border-light-gray-200 dark:border-gray-600 rounded-lg p-4">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-medium text-light-gray-900 dark:text-white">
                        {storePrice.storeName}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeStorePrice(storePrice.storeId)}
                        className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 text-sm"
                      >
                        Supprimer
                      </button>
                    </div>
                    
                    <div className="grid md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-1">
                          {t('ingredients.price')} ({currency})
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={storePrice.price}
                          onChange={(e) => handleStorePriceChange(storePrice.storeId, 'price', e.target.value)}
                          className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 text-sm bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                          placeholder="4.99"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-1">
                          Quantité
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={storePrice.quantity}
                          onChange={(e) => handleStorePriceChange(storePrice.storeId, 'quantity', e.target.value)}
                          className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 text-sm bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                          placeholder="500"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-1">
                          Unité
                        </label>
                        <select
                          value={storePrice.unit}
                          onChange={(e) => handleStorePriceChange(storePrice.storeId, 'unit', e.target.value)}
                          className="w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 text-sm bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                        >
                          {units.map(unit => (
                            <option key={unit} value={unit}>{unit}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Calcul du prix au kg/litre */}
                    {storePrice.price && storePrice.quantity && (
                      <div className="mt-3 p-2 bg-light-blue-50 dark:bg-light-blue-900/20 rounded text-sm">
                        <span className="text-light-blue-800 dark:text-light-blue-300">
                          {t('ingredients.unitPrice')}: <strong>{formatPrice(parseFloat(storePrice.price) / parseFloat(storePrice.quantity))} / {storePrice.unit}</strong>
                        </span>
                      </div>
                    )}
                  </div>
                ))}
                
                {/* Bouton pour ajouter un autre magasin */}
                {getQuickSelectStores().length > 0 && (
                  <div className="text-center pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        const firstAvailable = getQuickSelectStores()[0];
                        if (firstAvailable) {
                          addStorePrice(firstAvailable.id);
                        }
                      }}
                      className="px-4 py-2 text-light-blue-600 dark:text-light-blue-400 hover:text-light-blue-800 dark:hover:text-light-blue-300 border border-light-blue-300 dark:border-light-blue-600 rounded-md hover:bg-light-blue-50 dark:hover:bg-light-blue-900/20 transition-colors text-sm"
                    >
                      + Ajouter {getQuickSelectStores()[0]?.displayName?.split(' - ')[0] || 'un autre magasin'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Boutons d'action */}
          <div className="flex justify-end gap-4">
            <button
              type="button"
              onClick={() => navigate('/ingredients')}
              className="px-6 py-2 border border-light-gray-300 dark:border-gray-600 text-light-gray-700 dark:text-gray-300 rounded-md hover:bg-light-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 bg-light-blue-600 text-white rounded-md hover:bg-light-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Ajout en cours...' : 'Ajouter l\'ingrédient'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddIngredient;
