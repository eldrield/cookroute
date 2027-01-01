import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ThemeSwitch from './ThemeSwitch';
import UserMenu from './UserMenu';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useUserSync } from '../hooks/useUserSync';

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { t } = useI18n();
  
  // Synchroniser avec les préférences utilisateur
  useUserSync();

  // Navigation adaptée selon l'état de connexion avec traductions
  const navigation = [
    { name: t('navigation.home') || 'Accueil', href: '/' },
    { name: t('navigation.recipes') || 'Recettes', href: '/recettes' },
    { name: t('navigation.ingredients') || 'Ingrédients', href: '/ingredients' },
    ...(isAuthenticated ? [
      { name: t('navigation.planning') || 'Planification', href: '/planification' },
      { name: 'Garde-manger', href: '/garde-manger' }
    ] : [])
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <header className="bg-white dark:bg-gray-900 shadow-sm border-b border-light-gray-200 dark:border-gray-700 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex-shrink-0">
            <Link to="/" className="text-2xl font-bold text-light-blue-600 dark:text-light-blue-400">
              CookRoute
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex space-x-8">
            {navigation.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive(item.href)
                    ? 'text-light-blue-600 dark:text-light-blue-400 bg-light-blue-50 dark:bg-light-blue-900/20'
                    : 'text-light-gray-700 dark:text-gray-300 hover:text-light-blue-600 dark:hover:text-light-blue-400 hover:bg-light-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                {item.name}
              </Link>
            ))}
          </nav>

          {/* User Menu + Theme Switch + Mobile menu button */}
          <div className="flex items-center gap-4">
            {/* User Menu - visible sur desktop */}
            <div className="hidden md:block">
              <UserMenu />
            </div>
            
            {/* Theme Switch - visible sur desktop */}
            <div className="hidden md:block">
              <ThemeSwitch />
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden">
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="inline-flex items-center justify-center p-2 rounded-md text-light-gray-700 dark:text-gray-300 hover:text-light-blue-600 dark:hover:text-light-blue-400 hover:bg-light-gray-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-light-blue-500"
              >
                <span className="sr-only">Ouvrir le menu principal</span>
                {!isMenuOpen ? (
                  <svg className="block h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                ) : (
                  <svg className="block h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMenuOpen && (
          <div className="md:hidden">
            <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3 border-t border-light-gray-200 dark:border-gray-700">
              {navigation.map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  onClick={() => setIsMenuOpen(false)}
                  className={`block px-3 py-2 rounded-md text-base font-medium transition-colors ${
                    isActive(item.href)
                      ? 'text-light-blue-600 dark:text-light-blue-400 bg-light-blue-50 dark:bg-light-blue-900/20'
                      : 'text-light-gray-700 dark:text-gray-300 hover:text-light-blue-600 dark:hover:text-light-blue-400 hover:bg-light-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  {item.name}
                </Link>
              ))}
              
              {/* User Menu + Theme Switch pour mobile */}
              <div className="px-3 py-2 border-t border-light-gray-200 dark:border-gray-700 mt-2 pt-4 space-y-4">
                {/* User Menu mobile */}
                <div className="md:hidden">
                  <UserMenu />
                </div>
                
                {/* Theme Switch mobile */}
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-light-gray-700 dark:text-gray-300">
                    Mode sombre
                  </span>
                  <ThemeSwitch />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
