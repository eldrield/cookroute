import { createContext, useContext, useState, useEffect } from 'react';
import { useI18n } from './I18nContext';
import { API_BASE_URL } from '../lib/api';

const CountryContext = createContext();

export const useCountry = () => {
  const context = useContext(CountryContext);
  if (!context) {
    throw new Error('useCountry must be used within a CountryProvider');
  }
  return context;
};

export const CountryProvider = ({ children }) => {
  const { country, currency, currencySymbol } = useI18n();
  const [countries, setCountries] = useState([]);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(false);

  // Charger la liste des pays
  const fetchCountries = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/countries`);
      if (response.ok) {
        const data = await response.json();
        setCountries(data);
      }
    } catch (error) {
      console.error('Erreur lors du chargement des pays:', error);
    } finally {
      setLoading(false);
    }
  };

  // Charger les magasins du pays actuel
  const fetchStoresForCountry = async (countryCode = country) => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/stores?country=${countryCode}`);
      if (response.ok) {
        const data = await response.json();
        setStores(data);
      }
    } catch (error) {
      console.error('Erreur lors du chargement des magasins:', error);
    } finally {
      setLoading(false);
    }
  };

  // Charger les données au montage et quand le pays change
  useEffect(() => {
    fetchCountries();
  }, []);

  useEffect(() => {
    if (country) {
      fetchStoresForCountry(country);
    }
  }, [country]);

  // Obtenir les informations du pays actuel
  const getCurrentCountry = () => {
    return countries.find(c => c.code === country);
  };

  // Obtenir les magasins prioritaires selon le pays
  const getPriorityStores = () => {
    const priorityByCountry = {
      'CA': ['IGA', 'Walmart', 'Metro', 'Costco', 'Maxi', 'Super C', 'Avril'],
      'FR': ['Auchan', 'Carrefour', 'Leclerc', 'Monoprix', 'Franprix', 'Casino', 'Intermarché']
    };
    
    const priorityNames = priorityByCountry[country] || [];
    const priorityStores = [];
    
    priorityNames.forEach(name => {
      const store = stores.find(s => 
        s.name.toLowerCase().includes(name.toLowerCase()) ||
        s.name.toLowerCase().includes(name.toLowerCase().replace(' ', ''))
      );
      if (store) {
        priorityStores.push({
          ...store,
          displayName: name === 'IGA' ? 'IGA - Indépendant Grocers Alliance' :
                      name === 'Walmart' ? 'Walmart - Grande surface avec épicerie' :
                      name === 'Metro' ? 'Metro - Épicerie québécoise de qualité' :
                      name === 'Costco' ? 'Costco - Magasin-entrepôt, achats en gros' :
                      name === 'Maxi' ? 'Maxi - Épicerie à prix réduits (Loblaws)' :
                      name === 'Super C' ? 'Super C - Supermarché à bas prix (Metro)' :
                      name === 'Avril' ? 'Avril Supermarché Santé - Épicerie santé et produits naturels' :
                      store.name
        });
      }
    });
    return priorityStores;
  };

  // Filtrer les magasins disponibles (non sélectionnés)
  const getAvailableStores = (selectedStoreIds = []) => {
    return stores.filter(store => !selectedStoreIds.includes(store.id));
  };

  const value = {
    // État
    countries,
    stores,
    loading,
    currentCountry: getCurrentCountry(),
    
    // Informations du pays actuel
    country,
    currency,
    currencySymbol,
    
    // Fonctions
    fetchCountries,
    fetchStoresForCountry,
    getPriorityStores,
    getAvailableStores,
    
    // Utilitaires
    isCanada: country === 'CA',
    isFrance: country === 'FR'
  };

  return (
    <CountryContext.Provider value={value}>
      {children}
    </CountryContext.Provider>
  );
};
