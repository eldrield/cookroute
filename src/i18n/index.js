import frCA from './fr-CA.json';
import enCA from './en-CA.json';
import frFR from './fr-FR.json';
import enFR from './en-FR.json';

// Dictionnaire des traductions
const translations = {
  'fr-CA': frCA,
  'en-CA': enCA,
  'fr-FR': frFR,
  'en-FR': enFR
};

// Langue par défaut
const DEFAULT_LANGUAGE = 'fr-CA';

// Fonction pour obtenir la langue du navigateur
const getBrowserLanguage = () => {
  const browserLang = navigator.language || navigator.userLanguage;
  
  // Mapper les codes navigateur vers nos codes
  const langMap = {
    'fr': 'fr-CA',
    'fr-CA': 'fr-CA',
    'fr-FR': 'fr-FR',
    'en': 'en-CA',
    'en-CA': 'en-CA',
    'en-US': 'en-CA',
    'en-GB': 'en-FR'
  };
  
  return langMap[browserLang] || langMap[browserLang.split('-')[0]] || DEFAULT_LANGUAGE;
};

// Fonction de traduction avec fallback
const translate = (key, language = DEFAULT_LANGUAGE, params = {}) => {
  const keys = key.split('.');
  let translation = translations[language];
  
  // Naviguer dans l'objet de traduction
  for (const k of keys) {
    translation = translation?.[k];
  }
  
  // Fallback vers la langue par défaut si traduction manquante
  if (!translation && language !== DEFAULT_LANGUAGE) {
    translation = translations[DEFAULT_LANGUAGE];
    for (const k of keys) {
      translation = translation?.[k];
    }
  }
  
  // Fallback vers la clé si aucune traduction trouvée
  if (!translation) {
    return key;
  }
  
  // Remplacer les paramètres {{param}}
  let result = translation;
  Object.keys(params).forEach(param => {
    result = result.replace(new RegExp(`{{${param}}}`, 'g'), params[param]);
  });
  
  return result;
};

// Fonction pour obtenir toutes les traductions d'une langue
const getTranslations = (language) => {
  return translations[language] || translations[DEFAULT_LANGUAGE];
};

// Fonction pour obtenir les langues disponibles
const getAvailableLanguages = () => {
  return Object.keys(translations);
};

// Fonction pour vérifier si une langue existe
const isLanguageSupported = (language) => {
  return translations.hasOwnProperty(language);
};

export {
  translations,
  translate,
  getTranslations,
  getAvailableLanguages,
  isLanguageSupported,
  getBrowserLanguage,
  DEFAULT_LANGUAGE
};
