import { createContext, useContext, useState, useEffect } from 'react';
import { translate, getBrowserLanguage, isLanguageSupported } from '../i18n';

const I18nContext = createContext();

export const useI18n = () => {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
};

export const I18nProvider = ({ children }) => {
  const [language, setLanguage] = useState(() => {
    // Récupérer la langue depuis localStorage ou navigateur
    const savedLanguage = localStorage.getItem('cookroute_language');
    if (savedLanguage && isLanguageSupported(savedLanguage)) {
      return savedLanguage;
    }
    return getBrowserLanguage();
  });

  const [country, setCountry] = useState(() => {
    // Récupérer le pays depuis localStorage ou déduire de la langue
    const savedCountry = localStorage.getItem('cookroute_country');
    if (savedCountry) {
      return savedCountry;
    }
    // Déduire le pays de la langue
    return language.includes('CA') ? 'CA' : 'FR';
  });

  const [currency, setCurrency] = useState(() => {
    return country === 'CA' ? 'CAD' : 'EUR';
  });

  const [currencySymbol, setCurrencySymbol] = useState(() => {
    return country === 'CA' ? '$' : '€';
  });

  // État pour forcer le re-rendu des traductions
  const [translationVersion, setTranslationVersion] = useState(0);

  // Fonction de traduction simplifiée
  const t = (key, params = {}) => {
    return translate(key, language, params);
  };

  // Changer de langue
  const changeLanguage = (newLanguage) => {
    if (isLanguageSupported(newLanguage)) {
      setLanguage(newLanguage);
      localStorage.setItem('cookroute_language', newLanguage);
      setTranslationVersion(prev => prev + 1); // Forcer le re-rendu
      
      // Mettre à jour le pays si nécessaire
      const newCountry = newLanguage.includes('CA') ? 'CA' : 'FR';
      if (newCountry !== country) {
        changeCountry(newCountry);
      }
    }
  };

  // Changer de pays
  const changeCountry = (newCountry) => {
    setCountry(newCountry);
    localStorage.setItem('cookroute_country', newCountry);
    
    // Mettre à jour la devise
    const newCurrency = newCountry === 'CA' ? 'CAD' : 'EUR';
    const newSymbol = newCountry === 'CA' ? '$' : '€';
    setCurrency(newCurrency);
    setCurrencySymbol(newSymbol);
    
    // Ajuster la langue si nécessaire
    if (newCountry === 'CA' && !language.includes('CA')) {
      changeLanguage('fr-CA');
    } else if (newCountry === 'FR' && !language.includes('FR')) {
      changeLanguage('fr-FR');
    }
  };

  // Formater un prix selon la locale
  const formatPrice = (price, showCurrency = true) => {
    if (!price && price !== 0) return '';
    
    // Intl attend une balise BCP 47 avec un tiret (« fr-CA »), pas « fr_CA »
    const locale = language.replace('_', '-');
    const formatter = new Intl.NumberFormat(locale, {
      style: showCurrency ? 'currency' : 'decimal',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    
    return formatter.format(price);
  };

  // Formater une date selon la locale
  const formatDate = (date, options = {}) => {
    const locale = language.replace('_', '-');
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      ...options
    }).format(new Date(date));
  };

  // Obtenir les langues disponibles pour le pays actuel
  const getAvailableLanguagesForCountry = () => {
    const languages = {
      'CA': [
        { code: 'fr-CA', name: 'Français 🇨🇦' },
        { code: 'en-CA', name: 'English 🇨🇦' }
      ],
      'FR': [
        { code: 'fr-FR', name: 'Français 🇫🇷' },
        { code: 'en-FR', name: 'English 🇫🇷' }
      ]
    };
    return languages[country] || [];
  };

  const value = {
    // État actuel
    language,
    country,
    currency,
    currencySymbol,
    translationVersion,
    
    // Fonctions
    t,
    changeLanguage,
    changeCountry,
    formatPrice,
    formatDate,
    getAvailableLanguagesForCountry,
    
    // Utilitaires
    isRTL: false, // Aucune de nos langues n'est RTL
    locale: language.replace('_', '-')
  };

  return (
    <I18nContext.Provider value={value}>
      {children}
    </I18nContext.Provider>
  );
};
