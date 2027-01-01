import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useUserSync } from '../hooks/useUserSync';
import { userService } from '../services/userService';
import CurrencyIndicator from '../components/CurrencyIndicator';
import { API_BASE_URL } from '../lib/api';

const Settings = () => {
  // Déjà ouverte depuis l'écran d'accueil : inutile d'expliquer comment l'y ajouter
  const installedAsApp =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);
  const navigate = useNavigate();
  const { user, isAuthenticated, loading: authLoading, logout } = useAuth();
  const { t, language, changeLanguage, currency, currencySymbol, country, changeCountry } = useI18n();
  
  const [countries, setCountries] = useState([]);
  const [availableLanguages, setAvailableLanguages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [lastUpdate, setLastUpdate] = useState(null);
  const [dataBusy, setDataBusy] = useState(false);
  const [dataMessage, setDataMessage] = useState('');

  // Loi 25 : télécharger une copie de ses données
  const handleExport = async () => {
    setDataBusy(true);
    setDataMessage('');
    try {
      const data = await userService.exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cookroute-mes-donnees.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDataMessage(err.message || 'Le téléchargement a échoué.');
    } finally {
      setDataBusy(false);
    }
  };

  // Loi 25 : supprimer son compte et ses données
  const handleDelete = async () => {
    const ok = window.confirm(
      'Supprimer définitivement votre compte, vos recettes, votre planification et vos listes ? Cette action est irréversible.',
    );
    if (!ok) return;
    setDataBusy(true);
    setDataMessage('');
    try {
      await userService.deleteMyAccount();
      await logout();
      navigate('/');
    } catch (err) {
      setDataMessage(err.message || 'La suppression a échoué.');
      setDataBusy(false);
    }
  };

  // Synchroniser avec les préférences utilisateur
  useUserSync();

  // Rediriger si non connecté (après chargement de l'auth seulement)
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/connexion');
    }
  }, [authLoading, isAuthenticated, navigate]);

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
      } finally {
        setLoading(false);
      }
    };

    fetchCountries();
  }, [country]);

  const handleCountryChange = async (countryCode) => {
    // Éviter les appels en boucle
    const updateKey = `country-${countryCode}`;
    if (lastUpdate === updateKey || saving) {
      return;
    }
    
    setSaving(true);
    setLastUpdate(updateKey);
    
    try {
      // Trouver le pays sélectionné
      const selectedCountry = countries.find(c => c.code === countryCode);
      if (!selectedCountry) {
        throw new Error('Pays non trouvé');
      }

      // Mettre à jour les langues disponibles
      setAvailableLanguages(selectedCountry.languages);
      
      // Changer automatiquement vers la première langue disponible
      const newLanguageCode = selectedCountry.languages.length > 0 
        ? selectedCountry.languages[0].code 
        : null;

      // Enregistrer sur le compte connecté (les visiteurs gardent le choix localement)
      if (user) {
        await userService.updateMyPreferences({ countryId: selectedCountry.id, languageCode: newLanguageCode });
      }

      // Mettre à jour les contexts locaux
      changeCountry(countryCode);
      if (newLanguageCode) {
        changeLanguage(newLanguageCode);
      }
      
      setMessage(t('settings.countryUpdated') || 'Pays mis à jour avec succès !');
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      console.error('Erreur lors du changement de pays:', error);
      setMessage(t('settings.countryUpdateError') || 'Erreur lors de la mise à jour du pays');
      setTimeout(() => setMessage(''), 3000);
    } finally {
      setSaving(false);
      // Réinitialiser après un délai
      setTimeout(() => setLastUpdate(null), 1000);
    }
  };

  const handleLanguageChange = async (languageCode) => {
    // Éviter les appels en boucle
    const updateKey = `language-${languageCode}`;
    if (lastUpdate === updateKey || saving) {
      return;
    }
    
    setSaving(true);
    setLastUpdate(updateKey);
    
    try {
      // Trouver le countryId actuel
      const currentCountry = countries.find(c => c.code === country);

      if (user) {
        await userService.updateMyPreferences({ countryId: currentCountry?.id, languageCode });
      }

      // Mettre à jour le context local
      changeLanguage(languageCode);
      
      setMessage(t('settings.languageUpdated') || 'Langue mise à jour avec succès !');
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      console.error('Erreur lors du changement de langue:', error);
      setMessage(t('settings.languageUpdateError') || 'Erreur lors de la mise à jour de la langue');
      setTimeout(() => setMessage(''), 3000);
    } finally {
      setSaving(false);
      // Réinitialiser après un délai
      setTimeout(() => setLastUpdate(null), 1000);
    }
  };

  const getCountryFlag = (countryCode) => {
    return countryCode === 'CA' ? '🇨🇦' : '🇫🇷';
  };

  const getCountryName = (countryCode) => {
    const countryObj = countries.find(c => c.code === countryCode);
    return countryObj ? countryObj.name : countryCode;
  };

  if (authLoading) {
    return null;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6">
            <div className="animate-pulse">
              <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/4 mb-4"></div>
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-8"></div>
              <div className="space-y-4">
                <div className="h-20 bg-gray-200 dark:bg-gray-700 rounded"></div>
                <div className="h-20 bg-gray-200 dark:bg-gray-700 rounded"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 py-8 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* En-tête */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-8 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-light-gray-900 dark:text-white">
                {t('settings.title') || 'Paramètres'}
              </h1>
              <p className="text-light-gray-600 dark:text-gray-300 mt-2">
                {t('settings.description') || 'Gérez vos préférences de pays, langue et devise'}
              </p>
            </div>
            <button
              onClick={() => navigate('/')}
              className="text-light-gray-600 dark:text-gray-300 hover:text-light-gray-800 dark:hover:text-white"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Message de confirmation */}
        {message && (
          <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-green-800 dark:text-green-200">
                  {message}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-8">
          {/* Installer sur le téléphone */}
          {!installedAsApp && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
              <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-2">📱 CookRoute sur votre téléphone</h2>
              <p className="text-sm text-light-gray-600 dark:text-gray-300">
                Ajoutez l’icône à l’écran d’accueil : CookRoute s’ouvre alors en plein écran, comme une application.
              </p>
              <ul className="mt-3 space-y-1 text-sm text-light-gray-700 dark:text-gray-300">
                <li><strong>iPhone (Safari) :</strong> bouton Partager, puis « Sur l’écran d’accueil ».</li>
                <li><strong>Android (Chrome) :</strong> menu ⋮, puis « Ajouter à l’écran d’accueil ».</li>
              </ul>
            </div>
          )}

          {/* Configuration actuelle */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-6">
              {t('settings.currentConfig') || 'Configuration actuelle'}
            </h2>
            
            <div className="grid md:grid-cols-3 gap-6">
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h3 className="font-medium text-blue-900 dark:text-blue-100 mb-2">
                  {t('settings.country') || 'Pays'}
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{getCountryFlag(country)}</span>
                  <span className="font-semibold text-blue-800 dark:text-blue-200">
                    {getCountryName(country)}
                  </span>
                </div>
              </div>

              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                <h3 className="font-medium text-green-900 dark:text-green-100 mb-2">
                  {t('settings.language') || 'Langue'}
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{getCountryFlag(country)}</span>
                  <span className="font-semibold text-green-800 dark:text-green-200">
                    {availableLanguages.find(l => l.code === language)?.name || language}
                  </span>
                </div>
              </div>

              <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-4">
                <h3 className="font-medium text-purple-900 dark:text-purple-100 mb-2">
                  {t('settings.currency') || 'Devise'}
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-xl">{currencySymbol}</span>
                  <span className="font-semibold text-purple-800 dark:text-purple-200">
                    {currency}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Sélection du pays */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-6">
              {t('settings.selectCountry') || 'Sélectionner votre pays'}
            </h2>
            
            <div className="grid md:grid-cols-2 gap-4">
              {countries.map(c => (
                <button
                  key={c.code}
                  onClick={() => handleCountryChange(c.code)}
                  disabled={saving || c.code === country}
                  className={`p-4 border-2 rounded-lg transition-all ${
                    c.code === country
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 dark:border-gray-600 hover:border-blue-300 dark:hover:border-blue-500'
                  } ${saving ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{getCountryFlag(c.code)}</span>
                    <div className="text-left">
                      <div className="font-semibold text-light-gray-900 dark:text-white">
                        {c.name}
                      </div>
                      <div className="text-sm text-light-gray-600 dark:text-gray-300">
                        {c.currency} {c.currencySymbol}
                      </div>
                    </div>
                    {c.code === country && (
                      <div className="ml-auto">
                        <svg className="w-5 h-5 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Sélection de la langue */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
            <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-6">
              {t('settings.selectLanguage') || 'Sélectionner votre langue'}
            </h2>
            
            <div className="grid md:grid-cols-2 gap-4">
              {availableLanguages.map(lang => (
                <button
                  key={lang.code}
                  onClick={() => handleLanguageChange(lang.code)}
                  disabled={saving || lang.code === language}
                  className={`p-4 border-2 rounded-lg transition-all ${
                    lang.code === language
                      ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                      : 'border-gray-200 dark:border-gray-600 hover:border-green-300 dark:hover:border-green-500'
                  } ${saving ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{lang.flagEmoji}</span>
                    <div className="text-left">
                      <div className="font-semibold text-light-gray-900 dark:text-white">
                        {lang.name}
                      </div>
                      <div className="text-sm text-light-gray-600 dark:text-gray-300">
                        {lang.code}
                      </div>
                    </div>
                    {lang.code === language && (
                      <div className="ml-auto">
                        <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Informations utilisateur */}
          {user && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
              <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-6">
                {t('settings.userInfo') || 'Informations utilisateur'}
              </h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-1">
                    {t('settings.name') || 'Nom'}
                  </label>
                  <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-md text-light-gray-900 dark:text-white">
                    {user.displayName || user.name}
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-light-gray-700 dark:text-gray-300 mb-1">
                    {t('settings.email') || 'Email'}
                  </label>
                  <div className="px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-md text-light-gray-900 dark:text-white">
                    {user.email}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Mes données (Loi 25) */}
          {user && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 transition-colors">
              <h2 className="text-xl font-semibold text-light-gray-900 dark:text-white mb-2">Mes données</h2>
              <p className="text-sm text-light-gray-600 dark:text-gray-400 mb-6">
                Téléchargez une copie de vos renseignements ou supprimez votre compte. Voir la{' '}
                <a href="/confidentialite" className="text-light-blue-600 dark:text-light-blue-400 underline">
                  politique de confidentialité
                </a>
                .
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={dataBusy}
                  className="px-4 py-2 rounded-md border border-light-gray-300 dark:border-gray-600 text-light-gray-900 dark:text-white hover:bg-light-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
                >
                  Télécharger mes données
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={dataBusy}
                  className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                >
                  Supprimer mon compte
                </button>
              </div>
              {dataMessage && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{dataMessage}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
