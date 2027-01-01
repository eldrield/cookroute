import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../lib/api';

const Register = () => {
  const navigate = useNavigate();
  const { register, loading, error, clearError, isAuthenticated } = useAuth();
  
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    countryId: '',
    languageCode: ''
  });

  const [localError, setLocalError] = useState('');
  const [countries, setCountries] = useState([]);
  const [availableLanguages, setAvailableLanguages] = useState([]);
  const [loadingCountries, setLoadingCountries] = useState(true);

  // Rediriger vers l'accueil si déjà connecté
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  // Charger les pays au montage du composant
  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/countries`);
        if (response.ok) {
          const data = await response.json();
          setCountries(data);
          
          // Sélectionner le Canada par défaut
          const canada = data.find(country => country.code === 'CA');
          if (canada) {
            setFormData(prev => ({
              ...prev,
              countryId: canada.id.toString(),
              languageCode: 'fr-CA' // Langue par défaut
            }));
            setAvailableLanguages(canada.languages || []);
          }
        }
      } catch (error) {
        console.error('Erreur lors du chargement des pays:', error);
      } finally {
        setLoadingCountries(false);
      }
    };

    fetchCountries();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    setFormData({
      ...formData,
      [name]: value
    });

    // Si changement de pays, mettre à jour les langues disponibles
    if (name === 'countryId') {
      const selectedCountry = countries.find(country => country.id.toString() === value);
      if (selectedCountry) {
        setAvailableLanguages(selectedCountry.languages || []);
        // Sélectionner la première langue disponible
        const firstLanguage = selectedCountry.languages?.[0]?.code || '';
        setFormData(prev => ({
          ...prev,
          countryId: value,
          languageCode: firstLanguage
        }));
      }
    }
    
    // Effacer les erreurs quand l'utilisateur tape
    if (localError) setLocalError('');
    if (error) clearError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    // Validations côté client
    if (formData.password !== formData.confirmPassword) {
      setLocalError('Les mots de passe ne correspondent pas');
      return;
    }

    if (formData.password.length < 8) {
      setLocalError('Le mot de passe doit contenir au moins 8 caractères');
      return;
    }

    if (!formData.countryId) {
      setLocalError('Veuillez sélectionner un pays');
      return;
    }

    if (!formData.languageCode) {
      setLocalError('Veuillez sélectionner une langue');
      return;
    }

    try {
      // Créer le compte via AuthContext
      await register({
        email: formData.email,
        password: formData.password,
        name: `${formData.firstName} ${formData.lastName}`,
        countryId: parseInt(formData.countryId),
        languageCode: formData.languageCode
      });

      // Rediriger vers le dashboard
      navigate('/');
    } catch (err) {
      setLocalError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-light-gray-50 dark:bg-gray-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="mt-6 text-center text-3xl font-bold text-light-gray-900 dark:text-white">
          Créer votre compte
        </h2>
        <p className="mt-2 text-center text-sm text-light-gray-600 dark:text-gray-300">
          Ou{' '}
          <Link
            to="/connexion"
            className="font-medium text-light-blue-600 dark:text-light-blue-400 hover:text-light-blue-500 dark:hover:text-light-blue-300"
          >
            connectez-vous à votre compte existant
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white dark:bg-gray-800 py-8 px-4 shadow-sm rounded-lg sm:px-10 transition-colors">
          {/* Affichage des erreurs */}
          {(localError || error) && (
            <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
              <p className="text-sm text-red-600 dark:text-red-400">
                {localError || error}
              </p>
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit}>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-light-gray-700 dark:text-gray-300">
                  Prénom
                </label>
                <div className="mt-1">
                  <input
                    id="firstName"
                    name="firstName"
                    type="text"
                    required
                    value={formData.firstName}
                    onChange={handleChange}
                    className="appearance-none block w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-light-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-light-gray-700 dark:text-gray-300">
                  Nom
                </label>
                <div className="mt-1">
                  <input
                    id="lastName"
                    name="lastName"
                    type="text"
                    required
                    value={formData.lastName}
                    onChange={handleChange}
                    className="appearance-none block w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-light-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-light-gray-700 dark:text-gray-300">
                Adresse email
              </label>
              <div className="mt-1">
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="appearance-none block w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-light-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                />
              </div>
            </div>

            {/* Sélection du pays et de la langue */}
            <div className="bg-light-blue-50 dark:bg-light-blue-900/20 border border-light-blue-200 dark:border-light-blue-800 rounded-md p-4 mb-4">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-light-blue-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm text-light-blue-800 dark:text-light-blue-200">
                    <strong>Personnalisation régionale :</strong> Sélectionnez votre pays pour voir les magasins locaux et votre langue préférée pour l'interface.
                  </p>
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="countryId" className="block text-sm font-medium text-light-gray-700 dark:text-gray-300">
                  Pays
                </label>
                <div className="mt-1">
                  <select
                    id="countryId"
                    name="countryId"
                    required
                    value={formData.countryId}
                    onChange={handleChange}
                    disabled={loadingCountries}
                    className="appearance-none block w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white disabled:opacity-50"
                  >
                    <option value="">
                      {loadingCountries ? 'Chargement...' : 'Sélectionnez votre pays'}
                    </option>
                    {countries.map(country => (
                      <option key={country.id} value={country.id}>
                        {country.code === 'CA' ? '🇨🇦' : '🇫🇷'} {country.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="languageCode" className="block text-sm font-medium text-light-gray-700 dark:text-gray-300">
                  Langue
                </label>
                <div className="mt-1">
                  <select
                    id="languageCode"
                    name="languageCode"
                    required
                    value={formData.languageCode}
                    onChange={handleChange}
                    disabled={availableLanguages.length === 0}
                    className="appearance-none block w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white disabled:opacity-50"
                  >
                    <option value="">Sélectionnez votre langue</option>
                    {availableLanguages.map(language => (
                      <option key={language.code} value={language.code}>
                        {language.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-light-gray-700 dark:text-gray-300">
                Mot de passe
              </label>
              <div className="mt-1">
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  className="appearance-none block w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-light-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-light-gray-700 dark:text-gray-300">
                Confirmer le mot de passe
              </label>
              <div className="mt-1">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  required
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="appearance-none block w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-light-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center">
              <input
                id="terms"
                name="terms"
                type="checkbox"
                required
                className="h-4 w-4 text-light-blue-600 focus:ring-light-blue-500 border-light-gray-300 rounded"
              />
              <label htmlFor="terms" className="ml-2 block text-sm text-light-gray-900 dark:text-white">
                J'accepte les{' '}
                <Link to="/conditions" target="_blank" className="text-light-blue-600 dark:text-light-blue-400 hover:text-light-blue-500 dark:hover:text-light-blue-300">
                  conditions d'utilisation
                </Link>{' '}
                et la{' '}
                <Link to="/confidentialite" target="_blank" className="text-light-blue-600 dark:text-light-blue-400 hover:text-light-blue-500 dark:hover:text-light-blue-300">
                  politique de confidentialité
                </Link>
              </label>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-light-blue-600 hover:bg-light-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-light-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Création en cours...
                  </div>
                ) : (
                  'Créer mon compte'
                )}
              </button>
            </div>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-light-gray-300 dark:border-gray-600" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white dark:bg-gray-800 text-light-gray-500 dark:text-gray-400">Démo</span>
              </div>
            </div>

            <div className="mt-6 text-center">
              <p className="text-sm text-light-gray-600 dark:text-gray-300">
                Envie d'essayer sans créer de compte ?{' '}
                <Link to="/connexion" className="font-medium text-light-blue-600 hover:underline dark:text-light-blue-400">
                  Utilisez le compte de démo
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
