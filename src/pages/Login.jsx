import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Compte public de démonstration (données fictives)
const DEMO_EMAIL = 'demo@cookroute.app';
const DEMO_PASSWORD = 'demo-cookroute';

const Login = () => {
  const navigate = useNavigate();
  const { login, loading, error, clearError, isAuthenticated } = useAuth();
  
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  const [localError, setLocalError] = useState('');

  // Si déjà connecté, rediriger vers l'accueil
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    // Effacer les erreurs quand l'utilisateur tape
    if (localError) setLocalError('');
    if (error) clearError();
  };

  const handleDemoLogin = async () => {
    setLocalError('');
    try {
      await login({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
      navigate('/planification');
    } catch {
      // L'erreur est affichée par le contexte d'authentification
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    try {
      await login({
        email: formData.email,
        password: formData.password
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
          Connexion à votre compte
        </h2>
        <p className="mt-2 text-center text-sm text-light-gray-600 dark:text-gray-300">
          Ou{' '}
          <Link
            to="/inscription"
            className="font-medium text-light-blue-600 dark:text-light-blue-400 hover:text-light-blue-500 dark:hover:text-light-blue-300"
          >
            créez un nouveau compte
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

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-light-gray-700 dark:text-gray-300">
                Mot de passe
              </label>
              <div className="mt-1">
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  className="appearance-none block w-full px-3 py-2 border border-light-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-light-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-light-blue-500 focus:border-light-blue-500 bg-white dark:bg-gray-700 text-light-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className="h-4 w-4 text-light-blue-600 focus:ring-light-blue-500 border-light-gray-300 rounded"
                />
                <label htmlFor="remember-me" className="ml-2 block text-sm text-light-gray-900 dark:text-white">
                  Se souvenir de moi
                </label>
              </div>

              <div className="text-sm">
                <Link to="/contact" className="font-medium text-light-blue-600 dark:text-light-blue-400 hover:text-light-blue-500 dark:hover:text-light-blue-300">
                  Mot de passe oublié ?
                </Link>
              </div>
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
                    Connexion en cours...
                  </div>
                ) : (
                  'Se connecter'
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

            <div className="mt-6 space-y-3 text-center">
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={loading}
                className="w-full rounded-md border border-light-blue-600 px-4 py-2 text-sm font-medium text-light-blue-700 transition-colors hover:bg-light-blue-50 disabled:opacity-60 dark:text-light-blue-300 dark:hover:bg-gray-700"
              >
                Essayer avec le compte de démo
              </button>
              <p className="text-xs text-light-gray-500 dark:text-gray-400">
                {DEMO_EMAIL} · mot de passe : {DEMO_PASSWORD}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
