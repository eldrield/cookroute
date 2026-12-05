import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';

const UserMenu = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      setIsOpen(false);
    } catch (error) {
      console.error('Erreur lors de la déconnexion:', error);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="flex items-center space-x-4">
        <Link
          to="/connexion"
          className="text-light-gray-600 dark:text-gray-300 hover:text-light-blue-600 dark:hover:text-light-blue-400 px-3 py-2 rounded-md text-sm font-medium transition-colors"
        >
          {t('auth.login') || 'Connexion'}
        </Link>
        <Link
          to="/inscription"
          className="bg-light-blue-600 hover:bg-light-blue-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
        >
          {t('auth.register') || 'Inscription'}
        </Link>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 text-light-gray-600 dark:text-gray-300 hover:text-light-blue-600 dark:hover:text-light-blue-400 px-3 py-2 rounded-md text-sm font-medium transition-colors"
      >
        <div className="w-8 h-8 bg-light-blue-600 rounded-full flex items-center justify-center text-white text-sm font-medium">
          {user?.displayName?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U'}
        </div>
        <span className="hidden md:block">{user?.displayName || user?.email}</span>
        <svg
          className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 rounded-md shadow-lg py-1 z-50 border border-light-gray-200 dark:border-gray-700">
          <div className="px-4 py-2 text-sm text-light-gray-700 dark:text-gray-300 border-b border-light-gray-200 dark:border-gray-700">
            <p className="font-medium">{user?.displayName || t('common.user') || 'Utilisateur'}</p>
            <p className="text-light-gray-500 dark:text-gray-400">{user?.email}</p>
          </div>
          
          <Link
            to="/profil"
            className="block px-4 py-2 text-sm text-light-gray-700 dark:text-gray-300 hover:bg-light-gray-100 dark:hover:bg-gray-700 transition-colors"
            onClick={() => setIsOpen(false)}
          >
            {t('userMenu.profile') || 'Mon profil'}
          </Link>
          
          <Link
            to="/mes-recettes"
            className="block px-4 py-2 text-sm text-light-gray-700 dark:text-gray-300 hover:bg-light-gray-100 dark:hover:bg-gray-700 transition-colors"
            onClick={() => setIsOpen(false)}
          >
            {t('userMenu.myRecipes') || 'Mes recettes'}
          </Link>
          
          <Link
            to="/parametres"
            className="block px-4 py-2 text-sm text-light-gray-700 dark:text-gray-300 hover:bg-light-gray-100 dark:hover:bg-gray-700 transition-colors"
            onClick={() => setIsOpen(false)}
          >
            {t('userMenu.settings') || 'Paramètres'}
          </Link>
          
          <hr className="my-1 border-light-gray-200 dark:border-gray-700" />
          
          <button
            onClick={handleLogout}
            className="block w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-light-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            {t('auth.logout') || 'Se déconnecter'}
          </button>
        </div>
      )}
    </div>
  );
};

export default UserMenu;
