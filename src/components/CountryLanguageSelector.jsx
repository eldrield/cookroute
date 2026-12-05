import { useState, useEffect } from 'react';
import { useI18n } from '../context/I18nContext';
import { useCountry } from '../context/CountryContext';
import { API_BASE_URL } from '../lib/api';

const CountryLanguageSelector = ({ className = '' }) => {
  const { language, changeLanguage, currency, currencySymbol } = useI18n();
  const { country, changeCountry } = useCountry();
  const [countries, setCountries] = useState([]);
  const [availableLanguages, setAvailableLanguages] = useState([]);

  // Charger les pays et langues disponibles
  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/countries`);
        if (response.ok) {
          const data = await response.json();
          setCountries(data);
          
          // Charger les langues du pays actuel
          const currentCountry = data.find(c => c.code === country);
          if (currentCountry) {
            setAvailableLanguages(currentCountry.languages || []);
          }
        }
      } catch (error) {
        console.error('Erreur lors du chargement des pays:', error);
      }
    };

    fetchCountries();
  }, [country]);

  const handleCountryChange = (countryCode) => {
    changeCountry(countryCode);
    
    // Mettre à jour les langues disponibles
    const selectedCountry = countries.find(c => c.code === countryCode);
    if (selectedCountry && selectedCountry.languages.length > 0) {
      setAvailableLanguages(selectedCountry.languages);
      // Changer automatiquement vers la première langue disponible
      changeLanguage(selectedCountry.languages[0].code);
    }
  };

  const getCountryFlag = (countryCode) => {
    return countryCode === 'CA' ? '🇨🇦' : '🇫🇷';
  };

  return (
    <div className={`flex items-center gap-4 ${className}`}>
      {/* Sélecteur de pays */}
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Pays:
        </span>
        <select
          value={country}
          onChange={(e) => handleCountryChange(e.target.value)}
          className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {countries.map(c => (
            <option key={c.code} value={c.code}>
              {getCountryFlag(c.code)} {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Sélecteur de langue */}
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Langue:
        </span>
        <select
          value={language}
          onChange={(e) => changeLanguage(e.target.value)}
          className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {availableLanguages.map(lang => (
            <option key={lang.code} value={lang.code}>
              {lang.flagEmoji} {lang.name}
            </option>
          ))}
        </select>
      </div>

      {/* Affichage de la devise */}
      <div className="flex items-center gap-2 px-3 py-1 bg-gray-100 dark:bg-gray-800 rounded-md">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Devise:
        </span>
        <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
          {currency} {currencySymbol}
        </span>
      </div>
    </div>
  );
};

export default CountryLanguageSelector;
