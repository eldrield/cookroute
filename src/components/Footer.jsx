import { Link } from 'react-router-dom';
import { useI18n } from '../context/I18nContext';

const Footer = () => {
  const { t } = useI18n();
  
  return (
    <footer className="bg-light-gray-50 dark:bg-gray-800 border-t border-light-gray-200 dark:border-gray-700 transition-colors">
      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
          {/* Links */}
          <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-6 text-center sm:text-left">
            <Link 
              to="/contact" 
              className="text-light-gray-600 dark:text-gray-400 hover:text-light-blue-600 dark:hover:text-light-blue-400 transition-colors"
            >
              {t('footer.contact') || 'Nous contacter'}
            </Link>
            <Link 
              to="/mentions-legales" 
              className="text-light-gray-600 dark:text-gray-400 hover:text-light-blue-600 dark:hover:text-light-blue-400 transition-colors"
            >
              {t('footer.legal') || 'Mentions légales'}
            </Link>
          </div>

          {/* Copyright */}
          <div className="text-light-gray-500 dark:text-gray-400 text-sm text-center">
            © {new Date().getFullYear()} CookRoute. {t('footer.rights') || 'Tous droits réservés.'}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
